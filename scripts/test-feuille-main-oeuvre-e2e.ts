/**
 * ─── LA FEUILLE « MAIN D'ŒUVRE » DU DEVIS, PAR SON GESTE ─────────────────────
 *
 * Sa planche du 1er novembre 2026, choisie le soir même (*« laisse comme tu as
 * fait, ensuite code ça »*) : « Main d'œuvre » ouvre une feuille qui montre le
 * calcul avant d'ajouter, et « Mes partenaires », à droite du titre, prend le
 * prix d'un partenaire avec sa marge (son idée du même soir).
 *
 * Ce que la suite éprouve, de la pastille à la base (`CLAUDE.md` §5 quater) :
 * son équipe arrive en jours d'homme au prix du jour ; un partenaire arrive à
 * son nom, dans son unité, à son prix multiplié par la marge LUE EN BASE ; sa
 * marge à lui passe avant celle de la main d'œuvre ; une heure se tape.
 */
import { lancerNavigateur } from "./e2e-browser";
import assert from "node:assert/strict";
import { Pool } from "pg";
import { creerPuisFiche } from "./_creer-chantier-e2e";
import { ADRESSE } from "./_adresse";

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
    const regler = async (repere: string, voulu: string) => {
      for (let essai = 0; essai < 400; essai++) {
        const lu = await texte(`[data-atlas="${repere}"]`);
        if (lu === voulu) return;
        const n = Number(lu.replace(/\D.*$/, "").replace("½", "0.5")) || (lu.startsWith("½") ? 0.5 : 0);
        const cible = Number(voulu.replace(/\D.*$/, "")) || 0.5;
        await page.click(`[data-atlas="${repere}-${n < cible ? "plus" : "moins"}"]`);
      }
      throw new Error(`${repere} n'arrive pas à « ${voulu} »`);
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
    });

    // **Sa capture du 18 novembre 2026** : rouvrir la feuille pour ajouter un
    // homme posait une SECONDE ligne à côté de la sienne. Sa réponse : la
    // feuille change sa ligne (`appli/soignee/devis-main-d-oeuvre-change-sa-ligne.html`).
    await cas("rouverte, la feuille repart de SA ligne, et un homme de plus la CHANGE : une seule ligne", async () => {
      await ouvrir();
      assert.equal(await texte('[data-atlas="mo-hommes"]'), "2");
      assert.equal(await texte('[data-atlas="mo-duree"]'), "2 jours");
      assert.equal(await page.locator('[data-atlas="mo-tarif"]').inputValue(), "280");
      assert.ok((await texte('[data-atlas="feuille-mo"]')).includes("Repris de votre ligne"), "la feuille ne dit pas qu'elle repart de sa ligne");
      // Sa réponse du 9 décembre 2026 : *« quand c'est sur une ligne main
      // d'œuvre, pourquoi il y a marqué changer ? C'est ajouter. »* Le mot
      // change ; le geste, lui, change toujours sa ligne (son choix du
      // 10 décembre, « Garder le changement »).
      assert.equal(await texte('[data-atlas="mo-valider"]'), "Ajouter la main d’œuvre");
      await page.click('[data-atlas="mo-hommes-plus"]');
      assert.equal(await texte('[data-atlas="mo-calcul"]'), "3 hommes × 2 jours × 280 €");
      await page.click('[data-atlas="mo-valider"]');
      let l = await lignesMO();
      for (const essai of [1, 2, 3, 4, 5, 6]) {
        if (l.length === 1 && Number(l[0].quantite) === 6) break;
        await page.waitForTimeout(essai * 500);
        l = await lignesMO();
      }
      assert.deepEqual(
        l.map((x) => ({ quantite: Number(x.quantite), montant: Number(x.montant) })),
        [{ quantite: 6, montant: 1680 }],
        "la feuille a posé une seconde ligne au lieu de changer la sienne"
      );
      const aLEcran = await page.locator('[data-atlas="croix-ligne"]').count();
      await ouvrir();
      assert.equal(await texte('[data-atlas="mo-hommes"]'), "3", "rouverte, la feuille ne repart pas de ses 3 hommes");
      assert.equal(await texte('[data-atlas="mo-duree"]'), "2 jours");
      // `exact` : le tiroir des retraits, fermé, porte aussi un « Annuler ».
      await page.getByRole("button", { name: "Annuler", exact: true }).click();
      assert.equal(await page.locator('[data-atlas="croix-ligne"]').count(), aLEcran, "l'écran a gardé une ligne en trop");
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

    await cas("un partenaire à la journée : son prix × la marge lue en base, la ligne ne le nomme pas", async () => {
      await page.click(`[data-atlas="mo-prix-${prixFaience}"]`);
      await regler("mo-duree", "3 jours");
      assert.equal(await texte('[data-atlas="mo-calcul"]'), "3 jours × 380 €, plus 20 %");
      assert.match(await texte('[data-atlas="mo-total"]'), /^1 368,00 €/);
      await page.click('[data-atlas="mo-valider"]');
      const l = (await quandIlYEnA(2))[1];
      assert.ok(l, "la ligne du partenaire n'est pas en base");
      assert.deepEqual(
        { libelle: l.libelle, quantite: Number(l.quantite), unite: l.unite, pu: Number(l.prix_unitaire), montant: Number(l.montant) },
        // Le nom du partenaire ne part pas chez le client (19 novembre 2026).
        { libelle: "Main d’œuvre", quantite: 3, unite: "jour", pu: 456, montant: 1368 }
      );
    });

    await cas("un partenaire à l'heure : la quantité se tape, et SA marge passe avant", async () => {
      await ouvrir();
      await page.click('[data-atlas="mo-partenaires"]');
      await page.click(`[data-atlas="mo-prix-${prixElagage}"]`);
      await page.fill('[data-atlas="mo-quantite"]', "6,5");
      assert.equal(await texte('[data-atlas="mo-calcul"]'), "6,5 heures × 60 €, plus 35 %");
      assert.match(await texte('[data-atlas="mo-total"]'), /^526,50 €/);
      await page.click('[data-atlas="mo-valider"]');
      const l = (await quandIlYEnA(3))[2];
      assert.ok(l, "la ligne à l'heure n'est pas en base");
      assert.deepEqual(
        { quantite: Number(l.quantite), unite: l.unite, pu: Number(l.prix_unitaire), montant: Number(l.montant) },
        { quantite: 6.5, unite: "h", pu: 81, montant: 526.5 }
      );
    });

    // **« -5 » heures ne devient plus 5** (le défaut relevé le 19 décembre
    // 2026, sa demande « fais-moi les petits défauts relevés ») : la lecture de
    // la quantité retirait tout ce qui n'est pas chiffre, signe compris, et la
    // ligne partait à 5 heures sans un mot.
    await cas("un partenaire à l'heure : « -5 » ne se lit pas 5, le bouton s'éteint et rien ne part", async () => {
      const avant = (await lignesMO()).length;
      await ouvrir();
      await page.click('[data-atlas="mo-partenaires"]');
      await page.click(`[data-atlas="mo-prix-${prixElagage}"]`);
      await page.fill('[data-atlas="mo-quantite"]', "-5");
      assert.equal(await texte('[data-atlas="mo-calcul"]'), "Écrivez une quantité au-dessus de zéro.");
      assert.equal(await page.locator('[data-atlas="mo-valider"]').isDisabled(), true, "le bouton ajoute « -5 » heures");
      // Quittée, la case refusée ne garde pas « -5 » : elle reprend ce qu'elle
      // portait et la phrase vient à la place du calcul, comme le jour par
      // homme (`useCaseQuiRefuse`, sa demande « refusé et pas affiché »).
      await page.locator('[data-atlas="mo-quantite"]').blur();
      assert.equal(await page.locator('[data-atlas="mo-quantite"]').inputValue(), "1", "la case garde « -5 » une fois quittée");
      assert.equal(await texte('[data-atlas="mo-calcul"]'), "Une quantité ne se tape pas en négatif.");
      assert.equal(await page.locator('[data-atlas="mo-valider"]').isDisabled(), true, "le bouton enregistre la quantité reprise, au doigt qui quitte la case");
      await page.fill('[data-atlas="mo-quantite"]', "1/2");
      assert.equal(await texte('[data-atlas="mo-calcul"]'), "Écrivez une quantité au-dessus de zéro.", "« 1/2 » se lit 12");
      await page.locator('[data-atlas="mo-quantite"]').blur();
      assert.equal(await texte('[data-atlas="mo-calcul"]'), "« 1/2 » n'est pas une quantité.");
      assert.equal(await page.locator('[data-atlas="mo-quantite"]').inputValue(), "1");
      // Un autre choix retire la phrase : le calcul qui change se montre.
      await page.fill('[data-atlas="mo-marge"]', "36");
      assert.match(await texte('[data-atlas="mo-calcul"]'), /^1 heure × 60 €/, "la phrase cache le calcul après un autre choix");
      await page.locator('[data-atlas="feuille-mo"]').getByRole("button", { name: "Annuler", exact: true }).click();
      await page.locator('[data-atlas="feuille-mo"]').waitFor({ state: "hidden" });
      assert.equal((await lignesMO()).length, avant, "une ligne est partie");
    });

    await cas("la croix ramène à son équipe, et un tarif effacé met SA ligne À CHIFFRER, jamais à zéro", async () => {
      await ouvrir();
      await page.click('[data-atlas="mo-partenaires"]');
      await page.click(`[data-atlas="mo-prix-${prixFaience}"]`);
      await page.click('[data-atlas="mo-revenir"]');
      await page.locator('[data-atlas="mo-tarif"]').waitFor();
      await page.fill('[data-atlas="mo-tarif"]', "");
      assert.equal(await texte('[data-atlas="mo-total"]'), "à chiffrer");
      await page.click('[data-atlas="mo-valider"]');
      // Sa ligne change (planche du 18 novembre 2026) : les deux partenaires
      // gardent les leurs, et il n'en naît pas une quatrième.
      let l = await lignesMO();
      for (const essai of [1, 2, 3, 4, 5, 6]) {
        if (l[0]?.a_chiffrer) break;
        await page.waitForTimeout(essai * 500);
        l = await lignesMO();
      }
      assert.equal(l.length, 3, `une ligne est née au lieu de changer la sienne : ${l.map((x) => x.libelle).join(", ")}`);
      assert.equal(l[0].a_chiffrer, true, "une main d'œuvre sans prix ne retient pas le devis");
      assert.equal(Number(l[0].montant), 0);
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

    // **Répartie, sa main d'œuvre n'a plus de ligne** (`ARCHITECTURE.md` §596) :
    // la feuille rouverte ne la voyait plus, et la reposer l'ajoutait à la
    // première. Son geste, par l'écran : c'est lui qui désigne les travaux.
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

    await cas("rouverte, la feuille repart de ses PARTS : « Repris de vos travaux », sur « Répartis », et la change", async () => {
      await ouvrir();
      // Sa planche du 20 novembre 2026 : 1 homme × 1 journée × 280 €, en
      // 140 € et 140 €, repris des travaux et non de la dictée.
      assert.equal(await texte('[data-atlas="mo-hommes"]'), "1");
      assert.equal(await texte('[data-atlas="mo-duree"]'), "1 journée");
      assert.equal(await page.locator('[data-atlas="mo-tarif"]').inputValue(), "280");
      assert.ok((await texte('[data-atlas="feuille-mo"]')).includes("Repris de vos travaux"), "la feuille ne dit pas qu'elle repart des travaux");
      await page.locator('[data-atlas="barre-main-oeuvre"]').waitFor();
      assert.equal(await texte('[data-atlas="mo-valider"]'), "Changer la main d’œuvre");
      await page.getByRole("button", { name: "Annuler", exact: true }).click();
    });

    await cas("répartie une seconde fois, sa main d'œuvre REMPLACE la première : les travaux gardent leurs 140 €", async () => {
      await sonEquipeAUneJournee();
      await page.locator('[data-atlas="barre-main-oeuvre"]').waitFor();
      const avant = await ecrite();
      await page.click('[data-atlas="mo-valider"]');
      await apresLAppui(avant);
      assert.deepEqual(
        (await lignes2()).map((x) => ({ montant: Number(x.montant), part: Number(x.part) })),
        [
          { montant: 340, part: 140 },
          { montant: 320, part: 140 },
        ],
        "la même main d'œuvre compte deux fois dans les travaux"
      );
    });

    await cas("reposée sur une ligne, sa main d'œuvre SORT des travaux : ils reviennent à 200 € et 180 €", async () => {
      await sonEquipeAUneJournee();
      // Sur une ligne, chaque travail montre déjà son prix SANS elle.
      await page.getByRole("button", { name: "Sur une ligne Main d'œuvre" }).click();
      assert.deepEqual(
        (await page.locator('[data-atlas="mo-ou"] [data-atlas="prix-du-travail"]').allInnerTexts()).map((p) => p.replace(/\s+/g, " ")),
        ["200 €", "180 €"],
        "les travaux montrent encore leur prix part comprise"
      );
      const avant = await ecrite();
      await page.click('[data-atlas="mo-valider"]');
      await apresLAppui(avant);
      assert.deepEqual(
        (await lignes2()).map((x) => ({ montant: Number(x.montant), part: x.part === null ? 0 : Number(x.part), mo: x.main_doeuvre })),
        [
          { montant: 200, part: 0, mo: false },
          { montant: 180, part: 0, mo: false },
          { montant: 280, part: 0, mo: true },
        ],
        "sa main d'œuvre est sur sa ligne ET dans les travaux"
      );
      const aLEcran = (await page.locator('[data-atlas="part-main-doeuvre"]').allInnerTexts()).length;
      assert.equal(aLEcran, 0, "l'écran dit encore une part sous les travaux");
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
