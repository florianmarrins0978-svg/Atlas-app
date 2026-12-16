/**
 * ─── LE DEVIS REVIENT DE L'APERÇU TEL QU'IL L'A LAISSÉ ──────────────────────
 *
 * **Sa remarque du 16 décembre 2026, capture à l'appui :** *« Quand je clique
 * sur aperçu et que je reviens en arrière, le gras souligné du devis a
 * disparu. »*
 *
 * Ce n'était pas l'affichage : au RETOUR, Next.js ressort le devis tel qu'il
 * avait été rendu au premier chargement (§391), et aucune écriture du devis
 * ne l'avait déclaré changé. L'écran revenait donc sans le gras, sans le prix
 * tapé, sans le titre ; et le premier geste suivant RÉÉCRIVAIT en base ce que
 * l'écran montrait, effaçant le gras pour de bon (`ARCHITECTURE.md` §709).
 *
 * Chaque cas joue son geste au doigt, puis pose deux questions :
 *
 * - **l'écran** revient-il tel qu'il l'a laissé ?
 * - **la base** garde-t-elle ce qu'il a fait, une fois qu'il a retouché la
 *   ligne ? C'est la question qui compte : l'écran faux se répare d'un
 *   rechargement, la base effacée ne se répare pas.
 *
 * Les deux portes du retour sont jouées : la flèche « Retour » de la
 * visionneuse (`router.back()`), et le geste du navigateur.
 */
import { lancerNavigateur, ECRAN_DU_PATRON } from "./e2e-browser";
import assert from "node:assert/strict";
import { Pool } from "pg";
import type { Page } from "playwright";
import { creerPuisFiche } from "./_creer-chantier-e2e";
import { ADRESSE, ACCUEIL_EXACT } from "./_adresse";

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

type EnBase = { libelle: string; forme: string | null; prix: string | null };

async function lignesEnBase(chantierId: string): Promise<EnBase[]> {
  return (
    await pool.query(
      `SELECT libelle, mise_en_forme::text AS forme, prix_unitaire::text AS prix
         FROM lignes_prix WHERE chantier_id = $1 ORDER BY ordre, created_at`,
      [chantierId]
    )
  ).rows as EnBase[];
}

async function titreEnBase(chantierId: string): Promise<string | null> {
  return (await pool.query(`SELECT titre FROM devis WHERE chantier_id = $1`, [chantierId])).rows[0]?.titre ?? null;
}

/** Attend que la base ait rattrapé l'écran : les écritures partent à la suite. */
async function quand<T>(lire: () => Promise<T>, vrai: (v: T) => boolean): Promise<T> {
  let v = await lire();
  for (const essai of [1, 2, 3, 4, 5, 6, 7, 8]) {
    if (vrai(v)) return v;
    await new Promise((r) => setTimeout(r, essai * 300));
    v = await lire();
  }
  return v;
}

/**
 * Ce que l'écran PEINT de la description : chaque bout de texte, gras ou non,
 * souligné ou non, lu sur le style calculé. Les balises ne se comparent pas :
 * la frappe pose `<b>`, le rendu depuis la base pose un `<span>` stylé, et
 * les deux se voient pareil.
 */
const peint = (page: Page, rang: number) =>
  page.evaluate(`(() => {
    const zone = document.querySelector('[aria-label="Description ${rang}"]');
    const bouts = [];
    const marcheur = document.createTreeWalker(zone, NodeFilter.SHOW_TEXT);
    for (let n = marcheur.nextNode(); n; n = marcheur.nextNode()) {
      if (!n.textContent.trim()) continue;
      const style = getComputedStyle(n.parentElement);
      let souligne = false;
      for (let e = n.parentElement; e && e !== zone.parentElement; e = e.parentElement) {
        if (getComputedStyle(e).textDecorationLine.includes("underline")) souligne = true;
      }
      bouts.push((Number(style.fontWeight) >= 600 ? "[gras]" : "") + (souligne ? "[souligné]" : "") + n.textContent);
    }
    return bouts.join(" | ");
  })()`) as Promise<string>;

const prixALEcran = (page: Page, rang: number) => page.getByLabel(`Prix unitaire ${rang}`).inputValue();

type Retour = "fleche" | "navigateur";

/** L'aperçu, puis le retour, par la porte demandée. */
async function aperçuPuisRetour(page: Page, par: Retour) {
  const devis = page.url();
  await page.locator('[data-atlas="apercu-pdf"]').click();
  await page.waitForURL((u) => u.pathname.startsWith("/documents/pdf"));
  // Il regarde son PDF : la page est posée avant qu'il revienne.
  await page.locator('[data-atlas="page-pdf"]').first().waitFor({ timeout: 20_000 });
  if (par === "fleche") await page.getByRole("link", { name: "Retour", exact: true }).first().click();
  else await page.goBack();
  await page.waitForURL(devis);
  await page.getByLabel("Description 1").waitFor();
}

/** Un chantier neuf et son devis, une ligne déjà écrite lors d'une visite d'avant. */
async function unDevisAvecUneLigne(page: Page, nom: string): Promise<{ id: string; adresse: string }> {
  await page.goto(`${BASE}/chantiers/nouveau`, { waitUntil: "networkidle" });
  await page.fill('input[placeholder="Bernard"]', nom);
  const id = await creerPuisFiche(page);
  const adresse = `${BASE}/chantiers/${id}/devis-complet`;
  await page.goto(adresse, { waitUntil: "networkidle" });
  await page.getByLabel("Description 1").click();
  await page.keyboard.type("chêne:");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Réduction de la hauteur");
  await page.getByLabel("Prix unitaire 1").click();
  await page.keyboard.type("1350");
  await page.getByLabel("Description 1").click();
  await quand(
    () => lignesEnBase(id),
    (l) => l.length === 1 && l[0].prix === "1350.00" && l[0].libelle.includes("Réduction")
  );
  // Il revient plus tard : c'est CE chargement que le retour ressortait.
  await page.goto(adresse, { waitUntil: "networkidle" });
  return { id, adresse };
}

/** Son geste exact : toute la description, gras puis souligné, puis le prix. */
async function grasSouligne(page: Page, id: string): Promise<string> {
  await page.getByLabel("Description 1").click();
  await page.keyboard.press("Control+Home");
  await page.keyboard.press("Control+Shift+End");
  await page.getByRole("button", { name: "Gras" }).click();
  await page.getByRole("button", { name: "Souligné" }).click();
  await page.getByLabel("Prix unitaire 1").click();
  const lignes = await quand(
    () => lignesEnBase(id),
    (l) => l[0]?.forme != null
  );
  assert.ok(lignes[0].forme, "Le gras n'est pas arrivé en base : le cas ne mesure rien.");
  return lignes[0].forme;
}

/** Il retouche la ligne sans rien changer : la description, puis le prix. */
async function ilRetouche(page: Page) {
  await page.getByLabel("Description 1").click();
  await page.keyboard.press("End");
  await page.getByLabel("Prix unitaire 1").click();
  await page.getByLabel("Description 1").click();
}

async function main() {
  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({ ...ECRAN_DU_PATRON });
  const page = await contexte.newPage();
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`);
  const marque = Date.now();

  console.log("Le devis revient de l'aperçu tel qu'il l'a laissé :");

  for (const par of ["fleche", "navigateur"] as const) {
    const porte = par === "fleche" ? "la flèche Retour" : "le retour du navigateur";

    await cas(`gras et souligné, l'aperçu, ${porte} : l'écran les montre, la base les garde`, async () => {
      const { id } = await unDevisAvecUneLigne(page, `M. Apercu ${par} ${marque}`);
      const forme = await grasSouligne(page, id);
      const avant = await peint(page, 1);
      assert.match(avant, /\[gras\]\[souligné\]chêne/, `Le gras ne se peint pas avant même l'aperçu : ${avant}`);

      await aperçuPuisRetour(page, par);
      const auRetour = await peint(page, 1);
      assert.equal(auRetour, avant, "Au retour de l'aperçu, la description n'est plus celle qu'il a laissée.");

      await ilRetouche(page);
      const apres = await quand(
        () => lignesEnBase(id),
        (l) => l[0]?.forme !== forme
      );
      assert.equal(apres[0].forme, forme, "Après le retour, retoucher la ligne a effacé le gras en base.");
    });
  }

  await cas("le texte et le prix changés pendant la visite reviennent de l'aperçu, et y restent", async () => {
    const { id } = await unDevisAvecUneLigne(page, `M. Apercu texte ${marque}`);
    await page.getByLabel("Description 1").click();
    await page.keyboard.press("Control+End");
    await page.keyboard.type(" et taille douce");
    await page.getByLabel("Prix unitaire 1").fill("1480");
    await page.getByLabel("Description 1").click();
    await quand(
      () => lignesEnBase(id),
      (l) => l[0]?.prix === "1480.00" && l[0].libelle.includes("taille douce")
    );

    await aperçuPuisRetour(page, "fleche");
    assert.match(await peint(page, 1), /taille douce/, "Au retour, la description a perdu ce qu'il venait d'écrire.");
    assert.equal(await prixALEcran(page, 1), "1480", "Au retour, le prix affiché est l'ancien.");

    await ilRetouche(page);
    await new Promise((r) => setTimeout(r, 1500));
    const apres = await lignesEnBase(id);
    assert.equal(apres[0].prix, "1480.00", "Retoucher la ligne a remis l'ancien prix en base.");
    assert.match(apres[0].libelle, /taille douce/, "Retoucher la ligne a remis l'ancienne description en base.");
  });

  await cas("une ligne ajoutée pendant la visite est toujours là au retour", async () => {
    const { id } = await unDevisAvecUneLigne(page, `M. Apercu ligne ${marque}`);
    await page.getByRole("button", { name: "Ajouter une ligne" }).first().click();
    await page.getByLabel("Description 2").click();
    await page.keyboard.type("Évacuation des déchets verts");
    await page.getByLabel("Prix unitaire 2").click();
    await page.keyboard.type("220");
    await page.getByLabel("Description 2").click();
    await quand(
      () => lignesEnBase(id),
      (l) => l.length === 2 && l[1].prix === "220.00"
    );

    await aperçuPuisRetour(page, "navigateur");
    await page.getByLabel("Description 2").waitFor({ timeout: 5000 }).catch(() => {
      throw new Error("Au retour, la ligne ajoutée pendant la visite a disparu de l'écran.");
    });
    assert.match(await peint(page, 2), /déchets verts/);
    assert.equal(await prixALEcran(page, 2), "220");
  });

  await cas("le titre donné pendant la visite revient de l'aperçu, et retoucher ne le remet pas à l'ancien", async () => {
    const { id } = await unDevisAvecUneLigne(page, `M. Apercu titre ${marque}`);
    const titre = page.getByLabel("Titre du devis");
    await titre.fill("Élagage du chêne");
    await page.getByLabel("Description 1").click();
    await quand(
      () => titreEnBase(id),
      (t) => t === "Élagage du chêne"
    );

    await aperçuPuisRetour(page, "fleche");
    assert.equal(await titre.inputValue(), "Élagage du chêne", "Au retour, le titre affiché est l'ancien.");

    await titre.click();
    await page.getByLabel("Description 1").click();
    await new Promise((r) => setTimeout(r, 1500));
    assert.equal(await titreEnBase(id), "Élagage du chêne", "Toucher le titre au retour a remis l'ancien en base.");
  });

  // **Sa ligne perdue du 16 décembre, rejouée avec l'aperçu au milieu.** *« J'ai
  // écrit un devis, j'ai ajouté une TVA à 10 et ma ligne s'est supprimée ! »*
  // Sans l'aperçu, une dizaine de séquences ne l'ont pas reproduite (§708).
  // Un devis NEUF ne porte que sa case ouverte au chargement : c'est ce rendu
  // que le retour ressortait, la ligne écrite entre-temps n'y était pas.
  for (const par of ["fleche", "navigateur"] as const) {
    const porte = par === "fleche" ? "la flèche Retour" : "le retour du téléphone";
    await cas(`un devis neuf, sa ligne écrite, l'aperçu, ${porte}, puis une TVA à 10 % : la ligne est toujours là`, async () => {
      await page.goto(`${BASE}/chantiers/nouveau`, { waitUntil: "networkidle" });
      await page.fill('input[placeholder="Bernard"]', `M. Apercu tva ${par} ${marque}`);
      const id = await creerPuisFiche(page);
      await page.goto(`${BASE}/chantiers/${id}/devis-complet`, { waitUntil: "networkidle" });
      await page.getByLabel("Description 1").click();
      await page.keyboard.type("Élagage d'un tilleul");
      await page.getByLabel("Prix unitaire 1").click();
      await page.keyboard.type("450");
      await page.getByLabel("Description 1").click();
      await quand(
        () => lignesEnBase(id),
        (l) => l.length === 1 && l[0].prix === "450.00"
      );

      await aperçuPuisRetour(page, par);
      await page.getByRole("button", { name: "Ajouter une TVA" }).click();
      const champ = page.locator('[data-atlas="feuille-tva"] input').first();
      await champ.waitFor();
      await champ.fill("10");
      await page.getByRole("button", { name: /Ajouter la TVA à 10/ }).click();
      await page.getByLabel("Taux de TVA de la catégorie 10 %").waitFor();
      await page.waitForTimeout(800);

      // L'écran et la base se jugent tous les deux : l'un faux ne doit pas
      // cacher ce que dit l'autre.
      const fautes: string[] = [];
      const aLEcran = await peint(page, 1);
      if (!aLEcran.includes("tilleul")) fautes.push(`Après la TVA à 10 %, la ligne n'est plus à l'écran (vu « ${aLEcran} »).`);
      const enBase = (await lignesEnBase(id)).filter((l) => l.libelle.trim());
      if (enBase.length !== 1 || !enBase[0].libelle.includes("tilleul")) {
        fautes.push(`Après la TVA à 10 %, la base porte ${JSON.stringify(enBase.map((l) => l.libelle))}.`);
      }
      if (fautes.length) throw new Error(fautes.join("\n    "));
    });
  }

  await cas("le devis envoyé, l'accueil, puis le retour : il se montre parti, plus en brouillon", async () => {
    // Un client joignable et une adresse : sans eux, l'envoi refuse.
    await page.goto(`${BASE}/chantiers/nouveau`, { waitUntil: "networkidle" });
    await page.fill('input[placeholder="Bernard"]', `M. Apercu envoi ${marque}`);
    await page.fill('input[placeholder="06 12 34 56 78"]', "06 55 44 33 22");
    await page.fill('[placeholder="12 rue des Lilas, Nantes"]', "10 rue des Lilas, Nantes");
    const id = await creerPuisFiche(page);
    const adresse = `${BASE}/chantiers/${id}/devis-complet`;
    await page.goto(adresse, { waitUntil: "networkidle" });
    await page.getByLabel("Description 1").click();
    await page.keyboard.type("Tonte et ramassage");
    await page.getByLabel("Prix unitaire 1").click();
    await page.keyboard.type("420");
    await page.getByLabel("Description 1").click();
    await quand(
      () => lignesEnBase(id),
      (l) => l.length === 1 && l[0].prix === "420.00"
    );
    // Il revient plus tard l'envoyer : c'est CE chargement que le retour ressortait.
    await page.goto(adresse, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Choisir la date" }).click();
    await page.waitForSelector('[data-atlas="invite-dates"]', { timeout: 30_000 });
    await page.getByRole("button", { name: "Envoyer le devis" }).click();
    await page.waitForURL(ACCUEIL_EXACT, { timeout: 30_000 });
    await page.goBack();
    await page.waitForURL(adresse);
    await page
      .locator("text=/il ne se modifie plus/")
      .first()
      .waitFor({ timeout: 5000 })
      .catch(() => {
        throw new Error("Au retour, le devis envoyé se montre encore en brouillon, à modifier et à envoyer.");
      });
  });

  await cas("un saut de page posé puis retiré dans l'aperçu : l'écran du devis suit, et sa croix ne le rajoute pas", async () => {
    const { id } = await unDevisAvecUneLigne(page, `M. Apercu saut ${marque}`);
    await page.getByRole("button", { name: "Ajouter une ligne" }).first().click();
    await page.getByLabel("Description 2").click();
    await page.keyboard.type("Évacuation des déchets verts");
    await page.getByLabel("Prix unitaire 2").click();
    await page.keyboard.type("220");
    await page.getByLabel("Description 1").click();
    const lignes = await quand(
      () => pool.query(`SELECT id, prix_unitaire::text AS prix FROM lignes_prix WHERE chantier_id = $1 ORDER BY ordre, created_at`, [id]),
      (r) => r.rows.length === 2 && r.rows[1].prix === "220.00"
    );
    const cle = `ligne:${lignes.rows[1].id}`;
    const sautsEnBase = async () =>
      (await pool.query(`SELECT sauts_de_page AS sauts FROM devis WHERE chantier_id = $1`, [id])).rows[0].sauts as string[];
    const sautsALEcran = page.locator('[data-atlas="saut-du-devis"]');

    // Dans l'aperçu, « Nouvelle page » devant la deuxième ligne.
    const devis = page.url();
    await page.locator('[data-atlas="apercu-pdf"]').click();
    const zone = page.locator(`[data-atlas="ligne-a-couper"][data-cle="${cle}"]`);
    await zone.waitFor({ timeout: 30_000 });
    await zone.scrollIntoViewIfNeeded();
    await zone.click();
    await page.locator('[data-atlas="nouvelle-page-ici"]').first().click();
    await quand(sautsEnBase, (s) => s.length === 1);
    assert.deepEqual(await sautsEnBase(), [cle], "Le saut n'est pas arrivé en base : le cas ne mesure rien.");
    await page.getByRole("link", { name: "Retour", exact: true }).first().click();
    await page.waitForURL(devis);
    await sautsALEcran.first().waitFor({ timeout: 5000 }).catch(() => {
      throw new Error("Au retour, l'écran du devis ne montre pas le saut posé dans l'aperçu.");
    });

    // Puis il le retire DANS L'APERÇU, et revient : l'écran ne le montre plus.
    // Montré quand même, sa croix BASCULE le saut, donc le remettrait en base.
    await page.locator('[data-atlas="apercu-pdf"]').click();
    await page.getByRole("button", { name: "Retirer le saut de page" }).first().click();
    await quand(sautsEnBase, (s) => s.length === 0);
    assert.deepEqual(await sautsEnBase(), [], "Le saut n'a pas été retiré dans l'aperçu : le cas ne mesure rien.");
    await page.goBack();
    await page.waitForURL(devis);
    await page.getByLabel("Description 1").waitFor();
    await page.waitForTimeout(800);
    assert.equal(await sautsALEcran.count(), 0, "Au retour, l'écran du devis montre encore le saut retiré dans l'aperçu.");
  });

  await navigateur.close();
  await pool.end();
  if (echecs) {
    console.error(`\n${echecs} cas en échec.`);
    process.exit(1);
  }
  console.log("\nTous les cas passent.");
}

main().catch(async (e) => {
  console.error(e);
  await pool.end().catch(() => undefined);
  process.exit(1);
});
