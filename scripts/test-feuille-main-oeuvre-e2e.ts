/**
 * ─── LA FEUILLE « MAIN D'ŒUVRE » DU DEVIS, PAR SON GESTE ─────────────────────
 *
 * Sa planche du 1er novembre 2026, choisie le soir même (*« laisse comme tu as
 * fait, ensuite code ça »*) : « Main d'œuvre » ouvre une feuille qui montre le
 * calcul avant d'ajouter, et « Mes partenaires », à droite du titre, prend le
 * prix d'un partenaire avec sa marge (son idée du même soir).
 *
 * Ce que la suite éprouve, de la pastille à la base (`CLAUDE.md` §5 quater) :
 * son équipe arrive en jours d'homme au prix du jour ; un partenaire prend son
 * prix multiplié par la marge LUE EN BASE ; sa marge à lui passe avant celle
 * de la main d'œuvre ; une heure se tape. **Et tout s'additionne sur UNE
 * ligne** (sa demande du 25 décembre 2026) : rouverte, la feuille ajoute à sa
 * ligne au lieu de la changer, et son équipe avec ses partenaires, réglés dans
 * le même geste, ne font qu'une ligne.
 */
import { lancerNavigateur } from "./e2e-browser";
import assert from "node:assert/strict";
import { Pool } from "pg";
import { creerPuisFiche } from "./_creer-chantier-e2e";
import { ADRESSE } from "./_adresse";
import { mkdirSync } from "node:fs";
import path from "node:path";

// Ce qu'il verra, pour le document du lot : la feuille, son équipe et son partenaire additionnés.
const CAPTURES = process.env.CAPTURES_E2E ?? "/tmp/captures-atlas";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const BASE = ADRESSE;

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

type LigneMO = { libelle: string; quantite: string; unite: string | null; prix_unitaire: string; montant: string; a_chiffrer: boolean };

async function main() {
  const marque = Date.now();
  const ent = (
    await pool.query(
      `SELECT m.entreprise_id FROM membres_entreprise m JOIN users u ON u.id = m.utilisateur_id WHERE u.email = 'demo@atlas.local' LIMIT 1`
    )
  ).rows[0].entreprise_id as string;

  // Deux partenaires à lui : l'un suit la marge de la main d'œuvre, l'autre a
  // la sienne. La marge générale est posée pour l'essai, puis rendue.
  const margeAvant = (await pool.query(`SELECT main_oeuvre FROM marges_achat WHERE entreprise_id = $1`, [ent])).rows[0];
  await pool.query(
    `INSERT INTO marges_achat (entreprise_id, main_oeuvre) VALUES ($1, 1.20)
       ON CONFLICT (entreprise_id) DO UPDATE SET main_oeuvre = 1.20`,
    [ent]
  );
  const morin = `Carrelage Morin ${marque}`;
  const durand = `Élagage Durand ${marque}`;
  const societe = async (nom: string, marge: string | null) =>
    (
      await pool.query(
        `INSERT INTO societes_achat (entreprise_id, rubrique, nom, marge) VALUES ($1, 'partenaire', $2, $3) RETURNING id`,
        [ent, nom, marge]
      )
    ).rows[0].id as string;
  const prix = async (societeId: string, nom: string, unite: string, prixHt: string) =>
    (
      await pool.query(
        `INSERT INTO prix_achat (entreprise_id, societe_id, nom, unite, prix_ht, source) VALUES ($1, $2, $3, $4, $5, 'essai') RETURNING id`,
        [ent, societeId, nom, unite, prixHt]
      )
    ).rows[0].id as string;
  const idMorin = await societe(morin, null);
  const idDurand = await societe(durand, "1.35");
  const prixFaience = await prix(idMorin, "Pose de faïence", "journée", "380");
  const prixElagage = await prix(idDurand, "Élagage", "heure", "60");

  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({ viewport: { width: 390, height: 900 } });
  const page = await contexte.newPage();
  try {
    await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
    await page.fill('input[name="email"]', "demo@atlas.local");
    await page.fill('input[name="password"]', "demo1234");
    await page.click('button[type="submit"]');
    await page.waitForURL(`${BASE}/`, { timeout: 20_000 });

    await page.goto(`${BASE}/chantiers/nouveau`, { waitUntil: "networkidle" });
    await page.fill('input[placeholder="Bernard"]', `Mme Main ${marque}`);
    const url = `${BASE}/chantiers/${await creerPuisFiche(page)}`;
    const chantierId = url.split("/").pop()!;
    await page.goto(`${url}/devis-complet`, { waitUntil: "networkidle" });

    const lignesMO = async () =>
      (
        await pool.query(
          `SELECT libelle, quantite::text, unite, prix_unitaire::text, montant::text, a_chiffrer
             FROM lignes_prix WHERE chantier_id = $1 AND main_doeuvre ORDER BY ordre`,
          [chantierId]
        )
      ).rows as LigneMO[];
    const quandIlYEnA = async (n: number) => {
      let l = await lignesMO();
      for (const essai of [1, 2, 3, 4, 5, 6]) {
        if (l.length >= n) break;
        await page.waitForTimeout(essai * 500);
        l = await lignesMO();
      }
      return l;
    };
    const texte = async (sel: string) => ((await page.locator(sel).first().textContent()) ?? "").replace(/\s+/g, " ").trim();
    const ouvrir = async () => {
      await page.click('[data-atlas="poser-main-doeuvre"]');
      await page.locator('[data-atlas="feuille-mo"]').waitFor();
    };
    // Son équipe et chaque partenaire ont leurs compteurs : `dans` dit lequel.
    const regler = async (repere: string, voulu: string, dans = '[data-atlas="mo-equipe"]') => {
      for (let essai = 0; essai < 400; essai++) {
        const lu = await texte(`${dans} [data-atlas="${repere}"]`);
        if (lu === voulu) return;
        const n = Number(lu.replace(/\D.*$/, "").replace("½", "0.5")) || (lu.startsWith("½") ? 0.5 : 0);
        const cible = Number(voulu.replace(/\D.*$/, "")) || 0.5;
        const plus = n < cible || (n === cible && voulu.includes("½") && !lu.includes("½"));
        await page.click(`${dans} [data-atlas="${repere}-${plus ? "plus" : "moins"}"]`);
      }
      throw new Error(`${repere} n'arrive pas à « ${voulu} »`);
    };
    const dernierMontant = async (voulu: number) => {
      let l = await lignesMO();
      for (const essai of [1, 2, 3, 4, 5, 6, 7]) {
        if (l.length === 1 && Number(l[0].montant) === voulu) break;
        await page.waitForTimeout(essai * 500);
        l = await lignesMO();
      }
      return l.map((x) => ({ quantite: Number(x.quantite), unite: x.unite, montant: Number(x.montant) }));
    };

    await cas("son équipe : 2 hommes × 2 jours × 280 €, montré AVANT, puis posé en jours d'homme", async () => {
      await ouvrir();
      await regler("mo-hommes", "2");
      await regler("mo-duree", "2 jours");
      await page.fill('[data-atlas="mo-tarif"]', "280");
      assert.equal(await texte('[data-atlas="mo-calcul"]'), "2 hommes × 2 jours × 280 €");
      assert.match(await texte('[data-atlas="mo-total"]'), /^1 120,00 €/);
      assert.deepEqual(await lignesMO(), [], "une ligne posée avant l'appui");
      await page.click('[data-atlas="mo-valider"]');
      const [l] = await quandIlYEnA(1);
      assert.deepEqual(
        { libelle: l.libelle, quantite: Number(l.quantite), unite: l.unite, pu: Number(l.prix_unitaire), montant: Number(l.montant), aChiffrer: l.a_chiffrer },
        { libelle: "Main d’œuvre", quantite: 4, unite: "jour/homme", pu: 280, montant: 1120, aChiffrer: false }
      );
      // **Sa capture du 30 décembre 2026** : sur un devis neuf, la première
      // ligne ouverte, vide, s'efface ; elle ne reste pas au-dessus de la main
      // d'œuvre, ni en base ni à l'écran.
      const toutes = (await pool.query(`SELECT main_doeuvre AS mo FROM lignes_prix WHERE chantier_id = $1`, [chantierId])).rows;
      assert.deepEqual(toutes, [{ mo: true }], `une ligne vide est restée en base : ${JSON.stringify(toutes)}`);
      const aLEcran = await page.locator('[role="textbox"][aria-label^="Description"]').allInnerTexts();
      assert.deepEqual(aLEcran.map((t) => t.trim()), ["Main d’œuvre"], `à l'écran : ${JSON.stringify(aLEcran)}`);
    });

    // **Sa demande du 25 décembre 2026** : *« si j'ajoute une main d'œuvre, je
    // quitte puis je rajoute une main d'œuvre, ça ne les additionne pas, il
    // faut ! »*. La feuille rouverte changeait sa ligne (planche du 18 novembre).
    await cas("rouverte, la feuille repart de sa dictée, et ce qu'elle ajoute S'ADDITIONNE à sa ligne", async () => {
      await ouvrir();
      assert.ok(!(await texte('[data-atlas="feuille-mo"]')).includes("Repris de votre ligne"), "la feuille repart encore de sa ligne");
      await regler("mo-hommes", "1");
      await regler("mo-duree", "1 journée");
      await page.fill('[data-atlas="mo-tarif"]', "280");
      const calcul = await texte('[data-atlas="mo-calcul"]');
      assert.ok(calcul.includes("1 homme × 1 journée × 280 €") && calcul.includes("Déjà sur votre ligne"), `le calcul ne dit pas ce qui s'additionne :\n${calcul}`);
      assert.match(await texte('[data-atlas="mo-total"]'), /^1 400,00 €/);
      assert.equal(await texte('[data-atlas="mo-valider"]'), "Ajouter la main d’œuvre");
      await page.click('[data-atlas="mo-valider"]');
      assert.deepEqual(await dernierMontant(1400), [{ quantite: 5, unite: "jour/homme", montant: 1400 }], "la feuille n'a pas additionné à sa ligne");
      await page.locator('[data-atlas="feuille-mo"]').waitFor({ state: "hidden" });
      assert.match(await page.locator("body").innerText(), /1\s400,00/, "l'écran ne montre pas la ligne additionnée");
    });

    await cas("« Mes partenaires » à droite du titre ouvre ses prix, rangés sous chaque partenaire", async () => {
      await ouvrir();
      await page.click('[data-atlas="mo-partenaires"]');
      await page.locator('[data-atlas="mo-liste"]').waitFor();
      const liste = await texte('[data-atlas="mo-liste"]');
      assert.ok(liste.includes(morin) && liste.includes(durand), `ses partenaires manquent :\n${liste}`);
      assert.ok(liste.includes("380 € la journée") && liste.includes("60 € l’heure"), `ses prix manquent :\n${liste}`);
      assert.ok(liste.includes("35 %"), "la marge propre de Durand n'est pas dite");
    });

    // Son geste, mot pour mot : *« cliquer sur la main d'œuvre 2 jours 1 homme,
    // puis passer sur mes partenaires, sélectionner leur prix, ajouter par
    // exemple 2 gars 1,5 journée, et que tout s'additionne avant de cliquer sur
    // ajouter »*.
    await cas("son équipe ET 2 gars d'un partenaire 1 journée ½, additionnés avant l'appui, puis sur sa seule ligne", async () => {
      await page.click(`[data-atlas="mo-prix-${prixFaience}"]`);
      const sonPartenaire = `[data-atlas="mo-partenaire-${prixFaience}"]`;
      await page.locator('[data-atlas="mo-equipe"]').waitFor();
      await regler("mo-hommes", "1");
      await regler("mo-duree", "2 jours");
      await page.fill('[data-atlas="mo-tarif"]', "280");
      await regler("mo-hommes", "2", sonPartenaire);
      await regler("mo-duree", "1 journée ½", sonPartenaire);
      const calcul = await texte('[data-atlas="mo-calcul"]');
      // 1 × 2 × 280 € = 560 € ; 2 × 1,5 × 380 € × 1,20 = 1 368 € ; 1 400 € déjà là.
      for (const attendu of ["1 homme × 2 jours × 280 €", "2 hommes × 1,5 jours × 380 €, plus 20 %", "Déjà sur votre ligne"]) {
        assert.ok(calcul.includes(attendu), `« ${attendu} » manque au calcul :\n${calcul}`);
      }
      assert.match(await texte('[data-atlas="mo-total"]'), /^3 328,00 €/);
      assert.equal((await lignesMO()).length, 1, "une ligne posée avant l'appui");
      mkdirSync(CAPTURES, { recursive: true });
      await page.locator('[data-atlas="feuille-mo"]').screenshot({ path: path.join(CAPTURES, "mo-equipe-et-partenaire.png") });
      await page.click('[data-atlas="mo-valider"]');
      // 3 328 € sur 10 jour/homme : 332,80 €, qui rend la somme au centime.
      assert.deepEqual(
        await dernierMontant(3328),
        [{ quantite: 10, unite: "jour/homme", montant: 3328 }],
        "son équipe et son partenaire ne sont pas sur une seule ligne"
      );
    });

    await cas("un partenaire à l'heure, son équipe retirée : la quantité se tape, SA marge passe avant, et la ligne passe au forfait", async () => {
      await ouvrir();
      await page.click('[data-atlas="mo-partenaires"]');
      await page.click(`[data-atlas="mo-prix-${prixElagage}"]`);
      await page.click('[data-atlas="mo-sans-equipe"]');
      assert.equal(await page.locator('[data-atlas="mo-equipe"]').count(), 0, "son équipe compte encore");
      await page.fill('[data-atlas="mo-quantite"]', "6,5");
      const calcul = await texte('[data-atlas="mo-calcul"]');
      assert.ok(calcul.includes("6,5 heures × 60 €, plus 35 %"), `le calcul du partenaire manque :\n${calcul}`);
      assert.match(await texte('[data-atlas="mo-total"]'), /^3 854,50 €/);
      await page.click('[data-atlas="mo-valider"]');
      // Des heures mêlées à ses jours : 1 forfait, au total exact (`mainDoeuvreAdditionnee`).
      assert.deepEqual(await dernierMontant(3854.5), [{ quantite: 1, unite: "forfait", montant: 3854.5 }]);
    });

    // **« -5 » heures ne devient plus 5** (le défaut relevé le 19 décembre
    // 2026, sa demande « fais-moi les petits défauts relevés ») : la lecture de
    // la quantité retirait tout ce qui n'est pas chiffre, signe compris, et la
    // ligne partait à 5 heures sans un mot.
    await cas("un partenaire à l'heure : « -5 » ne se lit pas 5, le bouton s'éteint et rien ne part", async () => {
      const avant = await lignesMO();
      await ouvrir();
      await page.click('[data-atlas="mo-partenaires"]');
      await page.click(`[data-atlas="mo-prix-${prixElagage}"]`);
      await page.fill('[data-atlas="mo-quantite"]', "-5");
      assert.ok((await texte('[data-atlas="mo-calcul"]')).includes("Écrivez une quantité au-dessus de zéro."));
      assert.equal(await page.locator('[data-atlas="mo-valider"]').isDisabled(), true, "le bouton ajoute « -5 » heures");
      // Quittée, la case refusée ne garde pas « -5 » : elle reprend ce qu'elle
      // portait et la phrase vient à la place du calcul, comme le jour par
      // homme (`useCaseQuiRefuse`, sa demande « refusé et pas affiché »).
      await page.locator('[data-atlas="mo-quantite"]').blur();
      assert.equal(await page.locator('[data-atlas="mo-quantite"]').inputValue(), "1", "la case garde « -5 » une fois quittée");
      assert.equal(await texte('[data-atlas="mo-calcul"]'), "Une quantité ne se tape pas en négatif.");
      assert.equal(await page.locator('[data-atlas="mo-valider"]').isDisabled(), true, "le bouton enregistre la quantité reprise, au doigt qui quitte la case");
      await page.fill('[data-atlas="mo-quantite"]', "1/2");
      assert.ok((await texte('[data-atlas="mo-calcul"]')).includes("Écrivez une quantité au-dessus de zéro."), "« 1/2 » se lit 12");
      await page.locator('[data-atlas="mo-quantite"]').blur();
      assert.equal(await texte('[data-atlas="mo-calcul"]'), "« 1/2 » n'est pas une quantité.");
      assert.equal(await page.locator('[data-atlas="mo-quantite"]').inputValue(), "1");
      // Un autre choix retire la phrase : le calcul qui change se montre.
      await page.fill('[data-atlas="mo-marge"]', "36");
      assert.ok((await texte('[data-atlas="mo-calcul"]')).includes("1 heure × 60 €"), "la phrase cache le calcul après un autre choix");
      await page.locator('[data-atlas="feuille-mo"]').getByRole("button", { name: "Annuler", exact: true }).click();
      await page.locator('[data-atlas="feuille-mo"]').waitFor({ state: "hidden" });
      assert.deepEqual(await lignesMO(), avant, "une ligne a bougé");
    });

    await cas("la croix retire le partenaire ; un tarif effacé ne s'additionne pas à sa ligne chiffrée, et le dit", async () => {
      const avant = await lignesMO();
      await ouvrir();
      await page.click('[data-atlas="mo-partenaires"]');
      await page.click(`[data-atlas="mo-prix-${prixFaience}"]`);
      await page.click('[data-atlas="mo-revenir"]');
      assert.equal(await page.locator(`[data-atlas="mo-partenaire-${prixFaience}"]`).count(), 0, "la croix n'a pas retiré le partenaire");
      await page.fill('[data-atlas="mo-tarif"]', "");
      assert.match(await texte('[data-atlas="mo-calcul"]'), /à chiffrer ne s’additionne pas/);
      assert.equal(await texte('[data-atlas="mo-total"]'), "à chiffrer");
      assert.equal(await page.locator('[data-atlas="mo-valider"]').isDisabled(), true, "une main d'œuvre sans prix s'ajoute à sa ligne chiffrée");
      await page.locator('[data-atlas="feuille-mo"]').getByRole("button", { name: "Annuler", exact: true }).click();
      assert.deepEqual(await lignesMO(), avant, "une ligne a bougé");
    });

    // ── RÉPARTIE SUR LES TRAVAUX — la même feuille, l'autre choix ───────────
    await page.goto(`${BASE}/chantiers/nouveau`, { waitUntil: "networkidle" });
    await page.fill('input[placeholder="Bernard"]', `M. Reparti ${marque}`);
    const url2 = `${BASE}/chantiers/${await creerPuisFiche(page)}`;
    const chantier2 = url2.split("/").pop()!;
    await page.goto(`${url2}/devis-complet`, { waitUntil: "networkidle" });
    const travaux = [
      ["Taille de la haie", "2", "100"],
      ["Broyage des branches", "1", "180"],
    ];
    for (const [rang, [libelle, qte, pu]] of travaux.entries()) {
      const zones = page.locator('[role="textbox"][aria-label*="escription"]');
      if ((await zones.count()) <= rang) await page.click('button:has-text("Ajouter une ligne")');
      for (const essai of [1, 2, 3, 4, 5]) {
        if ((await zones.count()) > rang) break;
        await page.waitForTimeout(essai * 300);
      }
      await zones.nth(rang).fill(libelle);
      await page.locator('input[aria-label*="Quantité"]').nth(rang).fill(qte);
      await page.locator('input[aria-label*="Prix unitaire"]').nth(rang).fill(pu);
      await page.keyboard.press("Tab");
      await page.waitForTimeout(500);
    }
    for (const essai of [1, 2, 3, 4]) {
      await page.goto(`${url2}/devis-complet`, { waitUntil: "networkidle" });
      if ((await page.locator("body").innerText()).includes("380,00")) break;
      await page.waitForTimeout(essai * 500);
    }
    const lignes2 = async () =>
      (
        await pool.query(
          `SELECT libelle, quantite::text, prix_unitaire::text, montant::text, part_main_doeuvre::text AS part, main_doeuvre
             FROM lignes_prix WHERE chantier_id = $1 AND libelle <> '' ORDER BY ordre`,
          [chantier2]
        )
      ).rows as { libelle: string; quantite: string; prix_unitaire: string; montant: string; part: string | null; main_doeuvre: boolean }[];

    await cas("répartie : la barre de l'appli s'ouvre dans la feuille, sur les travaux chiffrés", async () => {
      await ouvrir();
      await regler("mo-hommes", "1");
      await regler("mo-duree", "1 journée");
      await page.fill('[data-atlas="mo-tarif"]', "280");
      // Sur une ligne d'abord : sa planche du 16 novembre 2026, son « ok » du
      // 17. Plus de croix, qui ne changeait rien ; à sa place, le prix que la
      // ligne garde sur le devis.
      const ou = page.locator('[data-atlas="mo-ou"]');
      assert.equal(await ou.getByRole("button", { name: /^Retirer / }).count(), 0, "une croix reste sur une ligne, où elle ne change rien");
      assert.deepEqual(
        (await ou.locator('[data-atlas="prix-du-travail"]').allInnerTexts()).map((p) => p.replace(/\s+/g, " ")),
        ["200 €", "180 €"]
      );
      await page.getByRole("button", { name: "Répartis sur les travaux" }).click();
      await page.locator('[data-atlas="barre-main-oeuvre"]').waitFor();
      const noms = await page.locator('[data-atlas="mo-ou"]').innerText();
      assert.ok(noms.includes("Taille de la haie") && noms.includes("Broyage des branches"), `les travaux manquent :\n${noms}`);
      assert.equal(await texte('[data-atlas="mo-valider"]'), "Répartir la main d’œuvre");
      assert.deepEqual(
        (await lignes2()).map((l) => l.part),
        [null, null],
        "une part posée avant l'appui"
      );
    });

    // **Sa plainte du 9 décembre 2026** : *« la main d'œuvre s'affiche avec
    // les journées, mais je ne peux pas l'ajouter ; avant c'était possible »*.
    // Le bouton vivait sous la liste des travaux, hors de l'écran d'un
    // téléphone : il fallait savoir faire défiler la feuille. Les autres cas
    // n'y voient rien, `page.click` fait défiler tout seul.
    await cas("sur un téléphone, le bouton qui ajoute se voit dès l'ouverture, sans faire défiler la feuille", async () => {
      await page.setViewportSize({ width: 390, height: 664 });
      try {
        await page.locator('[data-atlas="feuille-mo"]').evaluate((f) => {
          for (let e: Element | null = f; e; e = e.parentElement) e.scrollTop = 0;
        });
        await page.waitForTimeout(300);
        const vu = await page.locator('[data-atlas="mo-valider"]').evaluate((b) => {
          const r = b.getBoundingClientRect();
          const dessus = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return { haut: r.top, bas: r.bottom, hauteur: r.height, ecran: innerHeight, aLui: !!dessus && b.contains(dessus) };
        });
        // Une boîte de zéro pixel ne prouve rien (`CLAUDE.md` §5).
        assert.ok(vu.hauteur > 0, "le bouton n'a pas de hauteur : rien n'est mesuré");
        assert.ok(vu.bas <= vu.ecran && vu.haut >= 0, `le bouton est hors de l'écran (${Math.round(vu.haut)} à ${Math.round(vu.bas)} px, écran de ${vu.ecran})`);
        assert.ok(vu.aLui, "le bouton est à l'écran, mais quelque chose le couvre");
      } finally {
        await page.setViewportSize({ width: 390, height: 900 });
      }
    });

    await cas("chaque travail reçoit sa part DANS son prix, la quantité ne bouge pas, et la base la garde", async () => {
      await page.click('[data-atlas="mo-valider"]');
      let l = await lignes2();
      for (const essai of [1, 2, 3, 4, 5, 6]) {
        if (l.every((x) => x.part !== null)) break;
        await page.waitForTimeout(essai * 500);
        l = await lignes2();
      }
      assert.deepEqual(
        l.map((x) => ({ q: Number(x.quantite), pu: Number(x.prix_unitaire), montant: Number(x.montant), part: Number(x.part), mo: x.main_doeuvre })),
        [
          { q: 2, pu: 170, montant: 340, part: 140, mo: false },
          { q: 1, pu: 320, montant: 320, part: 140, mo: false },
        ]
      );
    });

    await cas("le devis dit la part sous chaque travail, et « dont main d'œuvre HT » la compte", async () => {
      await page.goto(`${url2}/devis-complet`, { waitUntil: "networkidle" });
      const parts = await page.locator('[data-atlas="part-main-doeuvre"]').allInnerTexts();
      assert.deepEqual(
        parts.map((p) => p.replace(/\s+/g, " ")),
        ["dont 140,00 € de main d’œuvre", "dont 140,00 € de main d’œuvre"]
      );
      const totaux = (await page.locator("section").filter({ hasText: "Total TTC" }).last().innerText()).replace(/\s+/g, " ");
      assert.ok(totaux.includes("660,00"), `le total HT n'a pas pris la main d'œuvre :\n${totaux}`);
      assert.match(totaux, /dont main d’œuvre HT/);
      assert.equal(await page.locator('[data-atlas="montant-main-doeuvre"]').inputValue(), "280", "« dont » ne compte pas la main d'œuvre répartie");
    });

    // **Répartie encore, la part s'additionne** (`ARCHITECTURE.md` §769, qui
    // remplace §596 : une seconde répartition y remplaçait la première). Son
    // geste, par l'écran : c'est lui qui désigne les travaux.
    const ecrite = async () =>
      String((await pool.query(`SELECT max(updated_at)::text AS t FROM lignes_prix WHERE chantier_id = $1`, [chantier2])).rows[0].t);
    const apresLAppui = async (avant: string) => {
      for (const essai of [1, 2, 3, 4, 5, 6, 7, 8]) {
        if ((await ecrite()) !== avant) return;
        await page.waitForTimeout(essai * 500);
      }
      throw new Error("l'appui n'a rien écrit");
    };
    const sonEquipeAUneJournee = async () => {
      await ouvrir();
      await regler("mo-hommes", "1");
      await regler("mo-duree", "1 journée");
      await page.fill('[data-atlas="mo-tarif"]', "280");
    };

    await cas("rouverte, la feuille repart de sa dictée ; répartie encore, la part S'ADDITIONNE : 280 € par travail", async () => {
      await ouvrir();
      assert.ok(!(await texte('[data-atlas="feuille-mo"]')).includes("Repris de vos travaux"), "la feuille repart encore de ses parts");
      assert.equal(await texte('[data-atlas="mo-valider"]'), "Ajouter la main d’œuvre", "la feuille ne s'ouvre pas sur une ligne");
      await page.getByRole("button", { name: "Annuler", exact: true }).click();
      await sonEquipeAUneJournee();
      await page.getByRole("button", { name: "Répartis sur les travaux" }).click();
      await page.locator('[data-atlas="barre-main-oeuvre"]').waitFor();
      const avant = await ecrite();
      await page.click('[data-atlas="mo-valider"]');
      await apresLAppui(avant);
      assert.deepEqual(
        (await lignes2()).map((x) => ({ montant: Number(x.montant), part: Number(x.part) })),
        [
          { montant: 480, part: 280 },
          { montant: 460, part: 280 },
        ],
        "la seconde main d'œuvre n'est pas ajoutée à la première"
      );
    });

    await cas("sur une ligne, un tarif effacé arrive À CHIFFRER, jamais à zéro, et les travaux gardent leurs parts", async () => {
      await sonEquipeAUneJournee();
      await page.fill('[data-atlas="mo-tarif"]', "");
      assert.equal(await texte('[data-atlas="mo-total"]'), "à chiffrer");
      const avant = await ecrite();
      await page.click('[data-atlas="mo-valider"]');
      await apresLAppui(avant);
      assert.deepEqual(
        (await lignes2()).map((x) => ({ montant: Number(x.montant), part: x.part === null ? 0 : Number(x.part), mo: x.main_doeuvre })),
        [
          { montant: 480, part: 280, mo: false },
          { montant: 460, part: 280, mo: false },
          { montant: 0, part: 0, mo: true },
        ]
      );
      const [aChiffrer] = (
        await pool.query(`SELECT a_chiffrer FROM lignes_prix WHERE chantier_id = $1 AND main_doeuvre`, [chantier2])
      ).rows as { a_chiffrer: boolean }[];
      assert.equal(aChiffrer?.a_chiffrer, true, "une main d'œuvre sans prix ne retient pas le devis");
    });

    // **Sa capture du 30 décembre 2026, par la première TVA d'un devis neuf** :
    // « Ajouter une TVA » écrit d'abord sa première ligne, vide (`idEnBase`) ;
    // la main d'œuvre posée dans la première TVA doit la remplir, puis la
    // feuille rouverte doit la reconnaître comme SA ligne et s'y additionner.
    await page.goto(`${BASE}/chantiers/nouveau`, { waitUntil: "networkidle" });
    await page.fill('input[placeholder="Bernard"]', `Mme Neuve ${marque}`);
    const url3 = `${BASE}/chantiers/${await creerPuisFiche(page)}`;
    const chantier3 = url3.split("/").pop()!;
    await page.goto(`${url3}/devis-complet`, { waitUntil: "networkidle" });
    const lignes3 = async () =>
      (
        await pool.query(
          `SELECT libelle, main_doeuvre AS mo, montant::text AS montant, taux_tva::text AS taux FROM lignes_prix WHERE chantier_id = $1 ORDER BY ordre, created_at`,
          [chantier3]
        )
      ).rows as { libelle: string; mo: boolean; montant: string; taux: string | null }[];
    const quand3 = async (vrai: (v: Awaited<ReturnType<typeof lignes3>>) => boolean) => {
      let v = await lignes3();
      for (const essai of [1, 2, 3, 4, 5, 6, 7]) {
        if (vrai(v)) break;
        await page.waitForTimeout(essai * 400);
        v = await lignes3();
      }
      return v;
    };

    await cas("devis neuf, « Ajouter une TVA », puis « Main d’œuvre » dans la première TVA : sa ligne vide se remplit", async () => {
      await page.getByRole("button", { name: "Ajouter une TVA" }).click();
      const champ = page.locator('[data-atlas="feuille-tva"] input').first();
      await champ.waitFor();
      await champ.fill("10");
      await page.getByRole("button", { name: /Ajouter la TVA à 10/ }).click();
      await page.getByLabel("Taux de TVA de la catégorie 10 %").waitFor();
      await page.locator('[data-atlas="poser-main-doeuvre"]').first().click();
      await page.locator('[data-atlas="feuille-mo"]').waitFor();
      await regler("mo-hommes", "1");
      await regler("mo-duree", "1 journée");
      await page.fill('[data-atlas="mo-tarif"]', "280");
      await page.click('[data-atlas="mo-valider"]');
      const l = await quand3((v) => v.some((x) => x.mo));
      assert.deepEqual(
        l.map((x) => ({ mo: x.mo, montant: Number(x.montant), dix: x.taux === "10.00" })),
        [
          { mo: true, montant: 280, dix: false },
          { mo: false, montant: 0, dix: true },
        ],
        `la ligne vide de la première TVA est restée : ${JSON.stringify(l)}`
      );
      await page.locator('[data-atlas="feuille-mo"]').waitFor({ state: "hidden" });
    });

    await cas("rouverte, la feuille reconnaît cette ligne remplie comme la sienne, et s'y additionne", async () => {
      await page.locator('[data-atlas="poser-main-doeuvre"]').first().click();
      await page.locator('[data-atlas="feuille-mo"]').waitFor();
      await regler("mo-hommes", "1");
      await regler("mo-duree", "1 journée");
      await page.fill('[data-atlas="mo-tarif"]', "280");
      assert.ok((await texte('[data-atlas="mo-calcul"]')).includes("Déjà sur votre ligne"), "la feuille ne voit pas sa ligne remplie");
      await page.click('[data-atlas="mo-valider"]');
      const l = await quand3((v) => v.some((x) => x.mo && Number(x.montant) === 560));
      assert.deepEqual(
        l.filter((x) => x.mo).map((x) => Number(x.montant)),
        [560],
        `deux lignes de main d'œuvre, ou rien d'additionné : ${JSON.stringify(l)}`
      );
      const aLEcran = await page.locator('[role="textbox"][aria-label^="Description"]').allInnerTexts();
      assert.equal(aLEcran.filter((t) => t.trim() === "Main d’œuvre").length, 1, `à l'écran : ${JSON.stringify(aLEcran)}`);
    });
  } finally {
    await contexte.close();
    await navigateur.close();
    await pool.query(`DELETE FROM prix_achat WHERE id = ANY($1)`, [[prixFaience, prixElagage]]);
    await pool.query(`DELETE FROM societes_achat WHERE id = ANY($1)`, [[idMorin, idDurand]]);
    await pool.query(`UPDATE marges_achat SET main_oeuvre = $2 WHERE entreprise_id = $1`, [ent, margeAvant?.main_oeuvre ?? null]);
    await pool.end();
  }

  console.log(`\n${echecs === 0 ? "✅" : "❌"} La feuille de la main d'œuvre — ${echecs} échec(s).`);
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end().catch(() => {});
  process.exit(1);
});
