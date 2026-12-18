/**
 * LE DEVIS OUVERT SUIT CE QUI S'ÉCRIT AILLEURS — le client, l'adresse du
 * chantier, l'émetteur (17 décembre 2026, le reste de son point 3).
 *
 * Le point 3 a recalé les LIGNES du devis sur chaque rendu neuf du serveur
 * (`recalerLesLignes`). Le reste de l'en-tête vivait encore dans des états
 * semés une fois : le téléphone d'un client corrigé par l'assistant pendant
 * que le devis est ouvert restait l'ancien à l'écran. **Et c'était une perte,
 * pas un affichage en retard** : chaque case renvoie sa valeur en la quittant
 * (`ChampNu`, `onBlur`). Il touche la case, il la quitte, et l'ancien numéro
 * réécrit le nouveau.
 *
 * | | qui écrit ailleurs |
 * |---|---|
 * | le téléphone du client | l'assistant, devis ouvert |
 * | le téléphone de l'entreprise | un autre appareil, puis un geste sur le devis |
 * | l'adresse du chantier | un autre appareil, puis un geste sur le devis |
 *
 * Chaque cas juge l'écran ET la base : la case montre la valeur neuve, et la
 * base la garde après qu'il a touché la case. Un dernier cas tient l'autre
 * moitié de la règle : ce que le doigt écrit pendant qu'un rendu arrive ne
 * s'efface pas.
 */
import assert from "node:assert/strict";
import { Pool } from "pg";
import type { Page } from "playwright";
import { lancerNavigateur, ECRAN_DU_PATRON } from "./e2e-browser";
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

/** Attend que la base ait rattrapé l'écran : les écritures partent à la suite du geste. */
async function quand<T>(lire: () => Promise<T>, vrai: (v: T) => boolean, essais = 40): Promise<T> {
  let v = await lire();
  for (let i = 0; i < essais && !vrai(v); i++) {
    await new Promise((r) => setTimeout(r, 250));
    v = await lire();
  }
  return v;
}

const chiffres = (s: string | null | undefined) => (s ?? "").replace(/\D/g, "");

/**
 * CE QUE LA CASE MONTRE, une fois que l'écran neuf est posé.
 *
 * Next.js rend le résultat d'une action AVANT de poser l'écran que
 * `declarerLEcriture` a demandé (`server-action-reducer.js:258`), et le pose
 * dans une transition (`sequential-call-server.js:27`,
 * `app-router-instance.js:129`). Lue à l'instant de la croix de l'assistant,
 * la case montrait encore l'ancienne valeur une fois sur six sur main (une
 * sonde, le 18 décembre 2026), et la suite rougissait sans défaut du produit.
 * Une pause fixe le cachait seulement : elle a été retirée de
 * `unGesteSurLeDevis`.
 *
 * **Deux secondes, pas dix** : au-delà, il aurait le temps de fermer, de
 * toucher la case et d'en sortir, et la case renverrait l'ancienne valeur
 * par-dessus la neuve (`ChampNu`, `onBlur`). L'écran neuf est arrivé en moins
 * de 70 ms ici ; une case qui ne suit jamais (§720) rougit au bout des deux.
 */
const surLEcran = <T,>(lire: () => Promise<T>, vrai: (v: T) => boolean) => quand(lire, vrai, 8);

/** Des lettres seules : l'assistant lit le nom du client en lettres. */
const enLettres = (n: number) =>
  String(n)
    .split("")
    .map((c) => String.fromCharCode(97 + Number(c)))
    .join("");

/** Son geste : un devis neuf pour un client neuf, sa ligne écrite au doigt. */
async function unDevisPour(page: Page, nom: string): Promise<string> {
  await page.goto(`${BASE}/chantiers/nouveau`, { waitUntil: "networkidle" });
  await page.fill('input[placeholder="Bernard"]', nom);
  const id = await creerPuisFiche(page);
  await page.goto(`${BASE}/chantiers/${id}/devis-complet`, { waitUntil: "networkidle" });
  await page.getByLabel("Description 1").click();
  await page.keyboard.type("Élagage d'un tilleul");
  await page.getByLabel("Prix unitaire 1").click();
  await page.keyboard.type("450");
  await page.getByLabel("Description 1").click();
  await quand(
    async () => (await pool.query(`SELECT count(*)::int AS n FROM lignes_prix WHERE chantier_id = $1`, [id])).rows[0].n as number,
    (n) => n === 1
  );
  return id;
}

/**
 * Un geste sur le devis, rien de plus : un chiffre ajouté au prix de sa
 * ligne. L'écriture se déclare, et le serveur rend l'écran à nouveau, avec
 * ce qui a changé ailleurs : ce que l'écran montre se lit par `surLEcran`.
 */
async function unGesteSurLeDevis(page: Page, chantierId: string) {
  const avant = await prixEnBase(chantierId);
  await page.getByLabel("Prix unitaire 1").click();
  await page.keyboard.press("End");
  await page.keyboard.type("1");
  await page.getByLabel("Description 1").click();
  await quand(
    () => prixEnBase(chantierId),
    (p) => p !== avant
  );
}
const prixEnBase = async (chantierId: string) =>
  String((await pool.query(`SELECT prix_unitaire FROM lignes_prix WHERE chantier_id = $1 LIMIT 1`, [chantierId])).rows[0]?.prix_unitaire);

/** Son doigt dans la case, puis ailleurs : la case renvoie ce qu'elle montre. */
async function ilToucheLaCase(page: Page, aria: string) {
  await page.getByLabel(aria, { exact: true }).click();
  await page.getByLabel("Description 1").click();
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(800);
}

async function main() {
  const marque = Date.now();
  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({ ...ECRAN_DU_PATRON });
  const page = await contexte.newPage();
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`);

  const ent = (
    await pool.query(
      `SELECT m.entreprise_id FROM membres_entreprise m JOIN users u ON u.id = m.utilisateur_id WHERE u.email = 'demo@atlas.local' LIMIT 1`
    )
  ).rows[0]?.entreprise_id as string | undefined;
  assert.ok(ent, "Le compte de démonstration est absent : la base n'est pas amorcée.");
  const telephoneDuJour = (await pool.query(`SELECT telephone FROM entreprises WHERE id = $1`, [ent])).rows[0]?.telephone as string | null;

  console.log("Le devis ouvert suit ce qui s'écrit ailleurs :");

  try {
    await cas("le téléphone du client corrigé par l'assistant, devis ouvert : la case le montre, et sa case touchée le garde", async () => {
      const client = `Zorglub${enLettres(marque)}`;
      const id = await unDevisPour(page, client);
      const clientId = (await pool.query(`SELECT client_id FROM chantiers WHERE id = $1`, [id])).rows[0].client_id as string;

      await page.click('button[aria-label="Ouvrir l\'assistant"]');
      await page.fill('input[placeholder="Votre question…"]', `Change le téléphone du client ${client} : 06 12 34 56 78`);
      await page.click('button[aria-label="Envoyer"]');
      await page.waitForSelector("text=Appliquer les modifications", { timeout: 20_000 });
      await page.click("text=Appliquer les modifications");
      await page.waitForSelector("text=/, appliqué/", { timeout: 20_000 });
      const lu = await quand(
        async () => (await pool.query(`SELECT telephone FROM clients WHERE id = $1`, [clientId])).rows[0]?.telephone as string | null,
        (t) => chiffres(t) === "0612345678"
      );
      assert.equal(chiffres(lu), "0612345678", "l'assistant n'a pas écrit le téléphone");
      await page.click('[data-atlas="fermer-assistant"]');

      const aLEcran = await surLEcran(
        () => page.getByLabel("Téléphone du client", { exact: true }).inputValue(),
        (v) => chiffres(v) === "0612345678"
      );
      assert.equal(chiffres(aLEcran), "0612345678", `à l'écran, le téléphone du client est resté « ${aLEcran} »`);

      await ilToucheLaCase(page, "Téléphone du client");
      const garde = (await pool.query(`SELECT telephone FROM clients WHERE id = $1`, [clientId])).rows[0]?.telephone as string | null;
      assert.equal(chiffres(garde), "0612345678", `sa case touchée a réécrit le téléphone : « ${garde} » en base`);
    });

    await cas("le téléphone de l'entreprise changé sur un autre appareil : la case le montre au geste suivant, et le garde", async () => {
      const id = await unDevisPour(page, `Emetteur ${marque}`);
      await pool.query(`UPDATE entreprises SET telephone = '0699887766' WHERE id = $1`, [ent]);
      await unGesteSurLeDevis(page, id);

      const aLEcran = await surLEcran(
        () => page.getByLabel("Téléphone de l'entreprise", { exact: true }).inputValue(),
        (v) => chiffres(v) === "0699887766"
      );
      assert.equal(chiffres(aLEcran), "0699887766", `à l'écran, le téléphone de l'entreprise est resté « ${aLEcran} »`);

      await ilToucheLaCase(page, "Téléphone de l'entreprise");
      const garde = (await pool.query(`SELECT telephone FROM entreprises WHERE id = $1`, [ent])).rows[0]?.telephone as string | null;
      assert.equal(chiffres(garde), "0699887766", `sa case touchée a réécrit le téléphone de l'entreprise : « ${garde} » en base`);
    });

    // Le bloc « Chantier » ne paraît que si le client a sa propre adresse, et
    // qu'elle diffère (`adressesDuDocument`) : les deux changent ailleurs.
    await cas("l'adresse du chantier changée sur un autre appareil : elle paraît au geste suivant, et sa case touchée la garde", async () => {
      const id = await unDevisPour(page, `Adresse ${marque}`);
      const adresse = "12 rue des Tilleuls, 78200 Mantes-la-Jolie";
      const chezLui = "3 place du Marché, 78200 Mantes-la-Jolie";
      await pool.query(`UPDATE clients SET adresse = $2 WHERE id = (SELECT client_id FROM chantiers WHERE id = $1)`, [id, chezLui]);
      await pool.query(`UPDATE chantiers SET adresse_chantier = $2 WHERE id = $1`, [id, adresse]);
      await unGesteSurLeDevis(page, id);

      const adresseDuClient = await surLEcran(
        () => page.getByLabel("Adresse du client", { exact: true }).inputValue(),
        (v) => v.replace(/\s+/g, " ").trim() === chezLui
      );
      assert.equal(adresseDuClient.replace(/\s+/g, " ").trim(), chezLui, `à l'écran, l'adresse du client est « ${adresseDuClient} »`);

      const champ = page.getByLabel("Adresse du chantier", { exact: true });
      assert.ok((await surLEcran(() => champ.count(), (n) => n > 0)) > 0, "l'adresse du chantier n'a pas paru sur le devis");
      const aLEcran = await surLEcran(
        () => champ.inputValue(),
        (v) => v.replace(/\s+/g, " ").trim() === adresse
      );
      assert.equal(aLEcran.replace(/\s+/g, " ").trim(), adresse, `à l'écran, l'adresse du chantier est « ${aLEcran} »`);

      await ilToucheLaCase(page, "Adresse du chantier");
      const garde = (await pool.query(`SELECT adresse_chantier FROM chantiers WHERE id = $1`, [id])).rows[0]?.adresse_chantier as string | null;
      assert.equal(garde, adresse, `sa case touchée a réécrit l'adresse du chantier : « ${garde} » en base`);
    });

    // L'autre moitié de la règle : un rendu neuf arrive APRÈS chaque sortie de
    // case, pendant que le doigt écrit déjà dans la suivante. Remplacer
    // l'en-tête par celui du serveur effacerait ce qu'il tape.
    await cas("ce qu'il tape pendant qu'un rendu neuf arrive reste dans la case", async () => {
      const id = await unDevisPour(page, `Frappe ${marque}`);
      const avant = await prixEnBase(id);
      await page.getByLabel("Prix unitaire 1").click();
      await page.keyboard.press("End");
      await page.keyboard.type("2");
      await page.getByLabel("E-mail du client", { exact: true }).click();
      await page.keyboard.type("en.cours@exemple.fr", { delay: 60 });
      await quand(
        () => prixEnBase(id),
        (p) => p !== avant
      );
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(500);
      const aLEcran = await page.getByLabel("E-mail du client", { exact: true }).inputValue();
      assert.equal(aLEcran, "en.cours@exemple.fr", `le rendu neuf a mangé sa frappe : « ${aLEcran} »`);
    });
  } finally {
    await pool.query(`UPDATE entreprises SET telephone = $2 WHERE id = $1`, [ent, telephoneDuJour]);
    await navigateur.close();
    await pool.end();
  }

  console.log(echecs === 0 ? "\nTout est là." : `\n${echecs} échec(s).`);
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
