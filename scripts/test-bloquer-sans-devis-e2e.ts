import assert from "node:assert/strict";
import { devices } from "playwright";
import type { Page, Route } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { fermerLeTiroirDuPlanning } from "./_tiroir-planning-e2e";
import { pool } from "../src/server/db/client";
import { jourDuPatron } from "./_jour-e2e";
import { daterLeChantier } from "./_dater-chantier-e2e";
import { ADRESSE } from "./_adresse";
import { tachesDuDevis } from "../src/lib/taches-du-devis";

// ═══════════════════════════════════════════════════════════════════════════
// POSER UN CLIENT SUR UN JOUR, SANS DEVIS — sa planche du 10 septembre 2026
// ═══════════════════════════════════════════════════════════════════════════
//
// *« Si j'ai un chantier à rajouter ou quelque chose, que je puisse le faire
// sans devoir passer par la fiche client et le devis. »* Puis sa correction, en
// essayant `appli/bloquer-sans-devis.html` : *« à côté de Bernard il faut une
// touche annuler si on veut retourner sur les deux propositions, et pareil pour
// écrire ce que c'est — change le nom en un client. Et si le client n'est pas
// reconnu, il faut qu'il ajoute aussi sa fiche client automatiquement, comme
// pour les autres. »*
//
// **ON ENTRE PAR SA PORTE** (`CLAUDE.md` §5 quater). Les règles du geste sont
// tenues sans navigateur (`test-poser-un-client-db.ts`) ; ici on éprouve qu'il
// est ATTEIGNABLE : le +, les deux onglets, « Annuler » qui referme, la fiche
// qui s'ouvre sur un inconnu, et ce que la base porte après l'appui.
//
// Usage : npm run test:e2e -- --seulement bloquer-sans-devis

const BASE = ADRESSE;
const ECRAN_DU_PATRON = devices["iPhone 13"];

let echecs = 0;
async function cas(nom: string, verifier: () => Promise<void>) {
  try {
    await verifier();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

/** Un nom que personne ne porte : ce lot doit lui créer une fiche. */
const INCONNUE = `Mme Renard ${Date.now() % 100000}`;
/** Ce qui n'est PAS un client, et prend quand même la demi-journée. */
const BANQUE = `Banque ${Date.now() % 100000}`;
/** Une journée entière, qu'on cassera en deux pour faire attendre un morceau. */
const JOURNEE = `Formation ${Date.now() % 100000}`;
/** Un client facturé ailleurs (Unipros), noté en entier par « Autre chose ». */
const FACTURE_AILLEURS = `Jean Luloui ${Date.now() % 100000}`;

async function main() {
  console.log("=== Poser un client sur un jour, sans devis ===\n");

  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({ ...ECRAN_DU_PATRON });
  const page = await contexte.newPage();

  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 30_000 });

  /** Un jour ouvrable à venir, entièrement libre — et l'on feuillette. */
  const jourLibre = async (sauf?: string): Promise<string> => {
    const aujourdHui = jourDuPatron();
    const ouvrable = (iso: string) => ![0, 6].includes(new Date(`${iso}T12:00:00Z`).getUTCDay());
    for (let mois = 0; mois < 4; mois++) {
      if (mois > 0) {
        await page.click('button[aria-label="Mois suivant"]');
        await page.waitForTimeout(150);
      }
      const jours = await page.$$eval('[data-atlas="grille-mois"] [data-jour]', (l) =>
        l.map((e) => ({
          jour: e.getAttribute("data-jour"),
          matin: e.querySelector('[data-demi="matin"]')?.getAttribute("data-etat"),
          apres: e.querySelector('[data-demi="apres_midi"]')?.getAttribute("data-etat"),
        }))
      );
      const libre = jours.find(
        (j) =>
          j.jour &&
          j.jour > aujourdHui &&
          j.jour !== sauf &&
          ouvrable(j.jour) &&
          j.matin === "libre" &&
          j.apres === "libre"
      );
      if (libre?.jour) return libre.jour;
    }
    throw new Error("aucun jour ouvrable à venir entièrement libre, sur quatre mois");
  };

  const ouvrirLeJour = async (jour: string) => {
    await page.goto(`${BASE}/planning`, { waitUntil: "networkidle" });
    await page.waitForTimeout(700);
    await fermerLeTiroirDuPlanning(page);
    for (let i = 0; i < 4; i++) {
      if ((await page.locator(`[data-atlas="grille-mois"] [data-jour="${jour}"]`).count()) > 0) break;
      await page.click('button[aria-label="Mois suivant"]');
      await page.waitForTimeout(150);
    }
    await page.click(`[data-atlas="grille-mois"] [data-jour="${jour}"]`);
    await page.waitForSelector(`[data-atlas="carte-jour"][data-jour="${jour}"]`, { timeout: 15_000 });
    await page.waitForTimeout(400);
    return page.locator(`[data-atlas="carte-jour"][data-jour="${jour}"]`);
  };

  await page.goto(`${BASE}/planning`, { waitUntil: "networkidle" });
  await page.waitForTimeout(700);
  const jour = await jourLibre();
  console.log(`  · jour visé : ${jour}`);
  // Un second jour libre, pour le décor de la demi-journée en attente.
  await page.goto(`${BASE}/planning`, { waitUntil: "networkidle" });
  await page.waitForTimeout(700);
  const jourB = await jourLibre(jour);
  console.log(`  · second jour : ${jourB}`);

  // **« Ajouter » ouvre dans la carte, sur deux onglets** — son choix du
  // 7 décembre 2026 (`appli/soignee/ajouter-au-jour.html`, « dans la carte ») :
  // « Un client » et « Autre chose » toujours visibles, la liste d'attente sous
  // la recherche, et « Annuler » à côté de « Poser » qui referme tout.
  await cas("« Ajouter » ouvre deux onglets, et « Annuler » referme tout", async () => {
    const carte = await ouvrirLeJour(jour);
    await carte.locator('[data-atlas="ajouter"]').click();
    await page.waitForTimeout(300);
    assert.equal(
      await carte.locator('[data-atlas="voie-client"][aria-selected="true"]').count(),
      1,
      "« Ajouter » ne s'ouvre pas sur l'onglet « Un client »"
    );
    assert.equal(await carte.locator('[data-atlas="voie-temps"]').count(), 1, "l'onglet « Autre chose » manque");
    assert.equal(await carte.locator('[data-atlas="nom-du-client"]').count(), 1, "le champ du nom manque");
    assert.equal(
      await carte.locator('[data-atlas="client-travail"]').count(),
      0,
      "« Travaux à faire » s'affiche avant qu'un client soit choisi"
    );
    await carte.locator('[data-atlas="annuler-ajout"]').click();
    await page.waitForTimeout(300);
    assert.equal(
      await carte.locator('[data-atlas="voie-client"]').count(),
      0,
      "« Annuler » ne referme pas le geste"
    );
    assert.ok((await carte.locator('[data-atlas="ajouter"]').count()) >= 1, "« Ajouter » n'est pas revenu");
  });

  await cas("les onglets passent d'une voie à l'autre, sans rien refermer", async () => {
    // Sa demande du 10 septembre (*« une touche annuler si on veut retourner
    // sur les deux propositions »*) : les deux propositions restent à l'écran.
    const carte = await ouvrirLeJour(jour);
    await carte.locator('[data-atlas="ajouter"]').click();
    await page.waitForTimeout(300);
    await carte.locator('[data-atlas="voie-temps"]').click();
    await page.waitForTimeout(300);
    assert.equal(await carte.locator('[data-atlas="quoi-cest"]').count(), 1, "« Autre chose » ne montre pas son champ");
    assert.equal(await carte.locator('[data-atlas="nom-du-client"]').count(), 0, "le champ du client reste sous « Autre chose »");
    await carte.locator('[data-atlas="voie-client"]').click();
    await page.waitForTimeout(300);
    assert.equal(await carte.locator('[data-atlas="nom-du-client"]').count(), 1, "« Un client » ne revient pas");
    await carte.locator('[data-atlas="annuler-ajout"]').click();
    await page.waitForTimeout(300);
  });

  await cas("un client INCONNU : sa fiche s'ouvre, et le geste la crée", async () => {
    const carte = await ouvrirLeJour(jour);
    await carte.locator('[data-atlas="ajouter"]').click();
    await page.waitForTimeout(300);
    await carte.locator('[data-atlas="voie-client"]').click();
    await page.waitForTimeout(300);
    await carte.locator('[data-atlas="nom-du-client"]').fill(INCONNUE);
    // **On attend la RÉPONSE du serveur**, jamais un délai : tant qu'il
    // cherche, l'écran ne dit rien — et c'est voulu, sinon « Inconnu »
    // clignoterait à chaque lettre.
    await carte.locator('[data-atlas="fiche-a-creer"]').waitFor({ state: "visible", timeout: 15_000 });
    assert.equal(
      await carte.locator('[data-atlas="client-travail"]').count(),
      1,
      "« Travaux à faire » manque sous la fiche d'un nouveau client"
    );
    await carte.locator('[data-atlas="fiche-telephone"]').fill("06 11 22 33 44");
    await carte.locator('[data-atlas="fiche-adresse"]').fill("5 rue des Lilas, Mantes");
    // **IL SE VISE, une fois amené sous les yeux.** Le tiroir du bas est
    // `fixed` : ce qui tombe dessous se clique très bien depuis un script et
    // pas du tout avec un pouce. On mesure donc le RECOUVREMENT — c'est ce
    // défaut qui a fait publier au tiroir sa propre hauteur (`--atlas-tiroir`).
    await carte
      .locator('[data-atlas="poser-le-client"]')
      .evaluate((e) => e.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(300);
    const vise = await page.evaluate(() => {
      const cible = document.querySelector<HTMLElement>('[data-atlas="poser-le-client"]');
      if (!cible) return null;
      const b = cible.getBoundingClientRect();
      if (b.width < 8 || b.height < 8) return null;
      const bandes = [...document.querySelectorAll<HTMLElement>("*")]
        .filter((e) => getComputedStyle(e).position === "fixed")
        .map((e) => e.getBoundingClientRect())
        .filter((r) => r.height > 8);
      return {
        recouvert: bandes.some(
          (r) => b.top < r.bottom && b.bottom > r.top && b.left < r.right && b.right > r.left
        ),
        hauteur: b.height,
      };
    });
    assert.ok(vise, "« Poser » n'a pas de boîte mesurable : rien n'est mesuré");
    assert.ok(!vise.recouvert, "« Poser » passe sous une bande fixe : il ne se vise pas");
    assert.ok(vise.hauteur >= 34, `« Poser » ne fait que ${Math.round(vise.hauteur)} px de haut`);

    // Un travail tapé sans toucher le « + » part aussi, comme sous « Autre chose ».
    await carte.locator('[data-atlas="client-travail"]').fill("Plantation de la haie");
    await carte.locator('[data-atlas="quand-poser"][data-quand="apres_midi"]').click();
    await carte.locator('[data-atlas="poser-le-client"]').click();

    // **Ce que la BASE porte, et non ce que l'écran espère.**
    const lu = async () => {
      const { rows } = await pool.query(
        `SELECT c.id, c.date_planifiee::text AS jour, c.duree_demi_journees AS duree,
                c.devis_envoye_at, cl.telephone, cl.adresse, c.travaux_a_la_main
           FROM chantiers c JOIN clients cl ON cl.id = c.client_id
          WHERE cl.nom = $1`,
        [INCONNUE]
      );
      return rows[0];
    };
    // **On attend le chantier POSÉ, pas seulement créé.** Le geste crée le
    // chantier puis le pose en deux transactions : lire entre les deux voyait
    // une date vide et accusait le produit d'un défaut qu'il n'a pas (vu le
    // 15 septembre 2026, quand poser s'est mis à faire suivre les équipes).
    let ligne = await lu();
    for (let i = 0; i < 40 && !ligne?.jour; i++) {
      await page.waitForTimeout(250);
      ligne = await lu();
    }
    assert.ok(ligne, "aucun chantier ni aucune fiche : le geste n'a rien écrit");
    assert.equal(ligne.jour, jour, "le chantier n'est pas sur le jour touché");
    assert.equal(ligne.duree, 1, "« Après-midi » a réservé autre chose qu'une demi-journée");
    assert.equal(ligne.devis_envoye_at, null, "un devis est parti alors qu'on n'en a rédigé aucun");
    assert.equal(ligne.telephone, "06 11 22 33 44", "le numéro n'est pas dans sa fiche");
    assert.equal(ligne.adresse, "5 rue des Lilas, Mantes", "l'adresse n'est pas dans sa fiche");
    assert.deepEqual(
      ligne.travaux_a_la_main,
      ["Plantation de la haie"],
      "le travail écrit sous la fiche d'un nouveau client n'est pas sur sa fiche d'intervention"
    );

    const creneaux = await pool.query(
      `SELECT jour::text AS jour, demi FROM creneaux_chantier WHERE chantier_id = $1`,
      [ligne.id]
    );
    assert.deepEqual(
      creneaux.rows.map((r) => `${r.jour} ${r.demi}`),
      [`${jour} apres_midi`],
      "la demi-journée prise n'est pas celle qu'il a choisie"
    );
  });

  await cas("rechargé, le chantier est sur la journée — et l'après-midi est pris", async () => {
    const carte = await ouvrirLeJour(jour);
    const dit = (await carte.innerText()).replace(/\s+/g, " ");
    assert.ok(
      dit.includes(INCONNUE),
      `la journée ne montre pas le chantier posé — lu : « ${dit.slice(0, 160)} »`
    );
    const apres = carte.locator('[data-atlas="demi"][data-bloc="apres_midi"]').first();
    assert.notEqual(
      await apres.getAttribute("data-sans-chantier"),
      "1",
      "l'après-midi s'annonce libre alors qu'il vient d'être pris"
    );
  });

  await cas("un client CONNU se retrouve au nom, ne se dédouble pas, et porte ses travaux à faire", async () => {
    const carte = await ouvrirLeJour(jour);
    await carte.locator('[data-atlas="ajouter"]').click();
    await page.waitForTimeout(300);
    await carte.locator('[data-atlas="voie-client"]').click();
    await page.waitForTimeout(300);
    await carte.locator('[data-atlas="nom-du-client"]').fill(INCONNUE);
    const propose = carte.locator('[data-atlas="client-trouve"]');
    await propose.first().waitFor({ state: "visible", timeout: 15_000 });
    await propose.first().click();
    await page.waitForTimeout(300);
    assert.equal(
      await carte.locator('[data-atlas="fiche-a-creer"]').count(),
      0,
      "l'écran propose de créer une fiche à quelqu'un qu'il vient de reconnaître"
    );
    // **Aucune case n'est cochée d'office** (sa planche B du 7 décembre) :
    // sans moment choisi, « Poser » refuse et dit ce qui manque.
    await carte.locator('[data-atlas="poser-le-client"]').click();
    await page.waitForTimeout(300);
    assert.match(
      await carte.locator('[data-atlas="ajout-ouvert"] [data-atlas="refus-du-geste"]').innerText(),
      /Il manque la durée/,
      "« Poser » sans moment choisi ne dit pas ce qui manque"
    );
    // **Sa demande du 26 décembre 2026**, sur une capture de « Un client » :
    // *« il faut pouvoir rajouter travaux à faire comme il y a dans autre
    // chose »*. Deux par le « + », un troisième tapé sans : il part aussi.
    for (const travail of ["Taille de la haie", "Tonte"]) {
      await carte.locator('[data-atlas="client-travail"]').fill(travail);
      await carte.locator('[data-atlas="client-ajouter-travail"]').click();
    }
    assert.equal(
      await carte.locator('[data-atlas="client-travail-ecrit"]').count(),
      2,
      "les deux travaux écrits ne se voient pas avant de poser"
    );
    await carte.locator('[data-atlas="client-travail"]').fill("Ramassage des feuilles");
    await carte.locator('[data-atlas="quand-poser"][data-quand="matin"]').click();
    // **Le chantier de CE geste, pas un autre du même client** : celui du
    // nouveau client, plus haut, porte déjà un travail.
    const dejaLa = (
      await pool.query(
        `SELECT c.id FROM chantiers c JOIN clients cl ON cl.id = c.client_id WHERE cl.nom = $1`,
        [INCONNUE]
      )
    ).rows.map((r) => r.id as string);
    await carte.locator('[data-atlas="poser-le-client"]').click();

    const travauxPoses = async () =>
      (
        await pool.query(
          `SELECT c.travaux_a_la_main FROM chantiers c JOIN clients cl ON cl.id = c.client_id
            WHERE cl.nom = $1 AND c.deleted_at IS NULL AND NOT (c.id = ANY($2::uuid[]))`,
          [INCONNUE, dejaLa]
        )
      ).rows[0]?.travaux_a_la_main;
    let ecrits = await travauxPoses();
    for (let i = 0; i < 40 && !ecrits; i++) {
      await page.waitForTimeout(250);
      ecrits = await travauxPoses();
    }
    assert.deepEqual(
      ecrits,
      ["Taille de la haie", "Tonte", "Ramassage des feuilles"],
      "les travaux à faire de « Un client » ne sont pas sur la fiche d'intervention"
    );

    const compte = async () =>
      Number(
        (await pool.query(`SELECT count(*) AS n FROM clients WHERE nom = $1`, [INCONNUE])).rows[0].n
      );
    for (let i = 0; i < 40 && (await compte()) === 1; i++) await page.waitForTimeout(250);
    assert.equal(await compte(), 1, "une seconde fiche a été créée pour le même client");
  });

  await cas("un nom retapé sans toucher la liste garde ses travaux à faire, et ils partent avec lui", async () => {
    // **Dans tous les cas** (sa règle du 26 décembre 2026 : *« quand on ajoute
    // un client, dans tous les cas, que l'on puisse ajouter un travail »*) : un
    // client touché, un travail écrit, puis « Changer » et le nom retapé sans
    // toucher la liste. « Poser » pose ce nom (le serveur le retrouve) : le bloc
    // reste donc à l'écran, avec ce qui y est écrit, et ce qu'il montre part.
    await page.goto(`${BASE}/planning`, { waitUntil: "networkidle" });
    await page.waitForTimeout(700);
    // **Pas le second jour** : la demi-journée rendue, juste après, a besoin de lui libre.
    const jourC = await jourLibre(jourB);
    const carte = await ouvrirLeJour(jourC);
    await carte.locator('[data-atlas="ajouter"]').click();
    await page.waitForTimeout(300);
    await carte.locator('[data-atlas="nom-du-client"]').fill(INCONNUE);
    await carte.locator('[data-atlas="client-trouve"]').first().waitFor({ state: "visible", timeout: 15_000 });
    await carte.locator('[data-atlas="client-trouve"]').first().click();
    await carte.locator('[data-atlas="client-travail"]').fill("Taille des rosiers");
    await carte.locator('[data-atlas="client-ajouter-travail"]').click();
    assert.equal(await carte.locator('[data-atlas="client-travail-ecrit"]').count(), 1, "le travail écrit ne se voit pas");
    await carte.locator('[data-atlas="client-retenu"] button', { hasText: "Changer" }).click();
    await carte.locator('[data-atlas="nom-du-client"]').fill(INCONNUE);
    await carte.locator('[data-atlas="client-trouve"]').first().waitFor({ state: "visible", timeout: 15_000 });
    assert.equal(
      await carte.locator('[data-atlas="client-travail"]').count(),
      1,
      "un nom écrit au-dessus de la liste se pose sans « Travaux à faire »"
    );
    assert.deepEqual(
      // **Le libellé, sans la croix qui le retire** : son nom accessible le dit.
      await carte.locator('[data-atlas="client-travail-ecrit"] button').evaluateAll((b) => b.map((x) => x.getAttribute("aria-label"))),
      ["Retirer Taille des rosiers"],
      "le travail écrit avant « Changer » ne se voit plus"
    );
    await carte.locator('[data-atlas="client-travail"]').fill("Broyage");
    await carte.locator('[data-atlas="quand-poser"][data-quand="matin"]').click();
    await carte.locator('[data-atlas="poser-le-client"]').click();
    const lu = async () =>
      (
        await pool.query(
          `SELECT c.travaux_a_la_main FROM chantiers c JOIN clients cl ON cl.id = c.client_id
            WHERE cl.nom = $1 AND c.date_planifiee = $2::date AND c.deleted_at IS NULL`,
          [INCONNUE, jourC]
        )
      ).rows[0];
    let ligne = await lu();
    for (let i = 0; i < 40 && !ligne; i++) {
      await page.waitForTimeout(250);
      ligne = await lu();
    }
    assert.ok(ligne, "« Poser » n'a rien posé sur le nom retapé");
    assert.deepEqual(
      ligne.travaux_a_la_main,
      ["Taille des rosiers", "Broyage"],
      "les travaux à l'écran ne sont pas partis avec le nom retapé"
    );
  });

  await cas("UNE DEMI-JOURNÉE RENDUE compte comme un chantier en attente, et reçoit ses travaux à faire", async () => {
    /*
     * **Sa panne du 11 septembre 2026, capture à l'appui :** *« j'en ai que
     * deux […] ça devait être un chantier en attente et un client »*. Une
     * demi-journée de M. Julien attendait sous « Sans date », et la voie qui
     * mène aux chantiers en attente avait DISPARU — elle ne comptait que les
     * chantiers sans date, et le sien en a une.
     *
     * **On installe l'état par la base**, puis on refait SON geste : c'est le
     * seul moyen d'atteindre « rien sous Sans date, mais un morceau en
     * attente » sans dépendre de ce qu'une autre suite a laissé.
     */
    // **Le décor se pose PAR L'ÉCRAN, puis se casse en base.** Chercher un
    // chantier d'une journée déjà là ferait dépendre ce contrôle de ce qu'une
    // autre suite a laissé — et il n'a rien mesuré du tout le premier soir.
    const carteJ = await ouvrirLeJour(jourB);
    await carteJ.locator('[data-atlas="ajouter"]').click();
    await page.waitForTimeout(300);
    await carteJ.locator('[data-atlas="voie-temps"]').click();
    await page.waitForTimeout(300);
    await carteJ.locator('[data-atlas="quoi-cest"]').fill(JOURNEE);
    // Un travail sur sa fiche dès sa naissance : la carte doit le relire.
    await carteJ.locator('[data-atlas="temps-travail"]').fill("Tonte du talus");
    // **La journée, ce sont les deux cases** (sa planche B du 7 décembre).
    await carteJ.locator('[data-atlas="quand-poser"][data-quand="matin"]').click();
    await carteJ.locator('[data-atlas="quand-poser"][data-quand="apres_midi"]').click();
    await carteJ.locator('[data-atlas="poser-le-temps"]').click();

    const sien = async () =>
      (await pool.query(`SELECT id FROM chantiers WHERE nom = $1 AND deleted_at IS NULL`, [JOURNEE]))
        .rows[0]?.id as string | undefined;
    let lui = await sien();
    for (let i = 0; i < 40 && !lui; i++) {
      await page.waitForTimeout(250);
      lui = await sien();
    }
    assert.ok(lui, "le décor n'a pas pu poser une journée entière : rien n'est mesuré");
    // On lui rend une demi-journée, comme « Déplacer » le ferait.
    const efface = await pool.query(
      `DELETE FROM creneaux_chantier WHERE chantier_id = $1 AND demi = 'apres_midi'`,
      [lui]
    );
    assert.equal(efface.rowCount, 1, "la demi-journée n'a pas pu être rendue : rien n'est mesuré");

    const carte = await ouvrirLeJour(jourB);
    // **Seul ce jour-là, sa fiche s'ouvre avec la journée** (« la C ») : sa
    // liste se charge en mémoire AVANT la pose, et la pose doit l'y mettre à
    // jour, sans quoi la fiche rouverte montrerait la liste d'avant.
    const compte = carte.locator('[data-atlas="compte-des-travaux"]');
    await compte.waitFor({ timeout: 15_000 });
    assert.equal((await compte.innerText()).trim(), "1 travail", "la fiche ouverte avec le jour ne lit pas son travail");
    await carte.locator('[data-atlas="ajouter"]').click();
    await page.waitForTimeout(400);
    // **La liste d'attente vit sous la recherche** (son choix du 7 décembre).
    assert.ok(
      (await carte.locator('[data-atlas="en-attente"]').count()) >= 1,
      "la liste d'attente a disparu alors qu'une demi-journée attend"
    );
    const enMain = carte.locator(`[data-qui-morceau="${lui}"]`);
    assert.equal(await enMain.count(), 1, "la demi-journée rendue n'est pas dans la liste");
    await enMain.click();
    await page.waitForTimeout(400);
    // **Choisie, elle se retient, et la moitié rendue se coche seule** (sa
    // version du 8 décembre 2026) : le matin est encore à lui, l'après-midi
    // attend. On la remet où elle était : cette suite ne salit pas la base.
    assert.equal(
      await carte.locator('[data-atlas="quand-poser"][data-quand="apres_midi"]').getAttribute("aria-pressed"),
      "true",
      "la moitié rendue ne se coche pas d'office"
    );
    assert.equal(
      await carte.locator('[data-atlas="quand-poser"][data-quand="matin"]').getAttribute("aria-pressed"),
      "false",
      "le matin, déjà à lui, se recoche"
    );
    // **Ses travaux à faire, sous le chantier qui attend** (sa réponse du
    // 26 décembre 2026 : « au cas où il a besoin de rajouter un travail ») :
    // ceux de sa fiche se lisent, celui qu'il ajoute part avec la pose.
    await carte.locator('[data-atlas="client-travail"]').waitFor({ timeout: 15_000 });
    assert.deepEqual(
      (await carte.locator('[data-atlas="client-travail-deja"]').allInnerTexts()).map((t) => t.trim()),
      ["Tonte du talus"],
      "les travaux déjà sur sa fiche ne se lisent pas sous le chantier qui attend"
    );
    await carte.locator('[data-atlas="client-travail"]').fill("Arrosage du massif");
    await carte.locator('[data-atlas="client-ajouter-travail"]').click();
    assert.equal(await carte.locator('[data-atlas="client-travail-ecrit"]').count(), 1, "le travail ajouté ne s'écrit pas");
    const poser = carte.locator('[data-atlas="poser-le-client"]');
    await poser.evaluate((e) => e.scrollIntoView({ block: "center" }));
    await poser.click();
    const rendue = async () =>
      Number(
        (
          await pool.query(
            `SELECT count(*) AS n FROM creneaux_chantier WHERE chantier_id = $1 AND demi = 'apres_midi'`,
            [lui]
          )
        ).rows[0].n
      );
    for (let i = 0; i < 40 && (await rendue()) === 0; i++) await page.waitForTimeout(250);
    assert.equal(await rendue(), 1, "la moitié cochée n'a pas été reposée");
    // La pose et ses travaux s'écrivent dans la même transaction : la moitié
    // revenue, les travaux sont là, ou ils ne viendront jamais.
    const { rows } = await pool.query(`SELECT travaux_a_la_main AS t FROM chantiers WHERE id = $1`, [lui]);
    assert.deepEqual(
      rows[0].t,
      ["Tonte du talus", "Arrosage du massif"],
      "le travail ajouté sous le chantier qui attend n'est pas sur sa fiche d'intervention"
    );
    // **Sa fiche, refermée puis rouverte sans recharger la page**, compte le
    // travail ajouté : c'est ce qu'il regarde, la base ne suffit pas.
    const jourDansLaGrille = page.locator(`[data-atlas="grille-mois"] button[data-jour="${jourB}"]`);
    await jourDansLaGrille.click();
    await page.waitForTimeout(400);
    await jourDansLaGrille.click();
    await compte.waitFor({ timeout: 15_000 });
    assert.equal(
      (await compte.innerText()).trim(),
      "2 travaux",
      "la fiche rouverte montre la liste d'avant la pose : les travaux ajoutés ne sont pas remontés"
    );
  });

  await cas("un chantier qui attend, venu d'un devis parti, reçoit un travail à côté du devis, et le devis ne bouge pas", async () => {
    /*
     * **Sa règle du 26 décembre 2026** : *« quand on ajoute un client, dans
     * tous les cas, que l'on puisse ajouter un travail et que ce travail-là
     * apparaisse dans les travaux à faire sur la fiche du client. Mais en
     * aucun cas que ça ne rajoute un travail sur le devis. Un devis envoyé, on
     * ne doit pas pouvoir le modifier. »* Les lignes du devis se lisent sans
     * croix, le travail ajouté part sur la fiche (`travaux_en_plus`), et les
     * lignes du devis restent ce qu'elles étaient, en base.
     */
    await page.goto(`${BASE}/planning`, { waitUntil: "networkidle" });
    await page.waitForTimeout(700);
    const jourD = await jourLibre();
    const carte = await ouvrirLeJour(jourD);
    await carte.locator('[data-atlas="ajouter"]').click();
    await page.waitForTimeout(400);
    const proposes = await carte.locator("[data-qui]").evaluateAll((l) => l.map((e) => e.getAttribute("data-qui")));
    // Le devis que la fiche lit : l'envoyé le plus récent (`devisÀImprimer`).
    const { rows } = await pool.query(
      `SELECT DISTINCT ON (c.id) c.id, d.id AS devis_id, c.travaux_a_la_main AS main, c.travaux_en_plus AS en_plus
         FROM chantiers c JOIN devis d ON d.chantier_id = c.id
        WHERE c.id = ANY($1::uuid[]) AND d.statut = 'envoye'
        ORDER BY c.id, d.numero_version DESC LIMIT 1`,
      [proposes]
    );
    assert.ok(rows[0], "aucun chantier sans date venu d'un devis envoyé dans la liste d'attente : rien n'est mesuré");
    const { id: lui, devis_id: devisId, main, en_plus: enPlusAvant } = rows[0];
    // **On le rend comme on l'a trouvé**, même en rouge : c'est souvent le seul
    // chantier qui attend, et le cas suivant le cherche (`CLAUDE.md` §5).
    const { rows: avantPose } = await pool.query(
      `SELECT date_planifiee::text AS jour, creneau_debut, duree_demi_journees FROM chantiers WHERE id = $1`,
      [lui]
    );
    try {
      const lignesDuDevis = async () =>
        (
          await pool.query(
            `SELECT id, libelle, quantite, unite, main_doeuvre AS "mainDoeuvre", prix_unitaire
               FROM lignes_devis WHERE devis_id = $1 ORDER BY ordre`,
            [devisId]
          )
        ).rows;
      const avant = await lignesDuDevis();
      const attendus = [...tachesDuDevis(avant), ...enPlusAvant];
      assert.ok(attendus.length > 0, "le devis choisi n'a aucune ligne à faire : rien n'est mesuré");

      await carte.locator(`[data-qui="${lui}"]`).click();
      await carte.locator('[data-atlas="client-travail"]').waitFor({ timeout: 15_000 });
      assert.deepEqual(
        (await carte.locator('[data-atlas="client-travail-deja"]').allInnerTexts()).map((t) => t.trim()),
        attendus,
        "les lignes du devis ne se lisent pas sous le chantier qui attend"
      );
      await carte.locator('[data-atlas="client-travail"]').fill("Arrosage du massif");
      await carte.locator('[data-atlas="client-ajouter-travail"]').click();
      // Sans durée connue, rien n'est coché d'office : le patron dit le moment.
      const matin = carte.locator('[data-atlas="quand-poser"][data-quand="matin"]');
      if ((await matin.getAttribute("aria-pressed")) !== "true") await matin.click();
      const poser = carte.locator('[data-atlas="poser-le-client"]');
      await poser.evaluate((e) => e.scrollIntoView({ block: "center" }));
      await poser.click();
      // Un devis signé il y a moins de quatorze jours ouvre la question du délai :
      // « Ajouter sans son accord » laisse partir le jour et le travail.
      const sansAccord = page.locator('[data-atlas="sans-accord"]');
      const question = await sansAccord.waitFor({ timeout: 4_000 }).then(
        () => true,
        () => false
      );
      if (question) await sansAccord.click();
      console.log(`  · délai de son client : ${question ? "« Ajouter sans son accord »" : "pas de question"}`);
      const ajoutes = async () =>
        (await pool.query(`SELECT travaux_en_plus AS t FROM chantiers WHERE id = $1`, [lui])).rows[0].t as string[];
      for (let i = 0; i < 40 && (await ajoutes()).length === enPlusAvant.length; i++) await page.waitForTimeout(250);
      assert.deepEqual(await ajoutes(), [...enPlusAvant, "Arrosage du massif"], "le travail ajouté n'est pas sur sa fiche");
      assert.deepEqual(await lignesDuDevis(), avant, "le devis envoyé a bougé");
      const relu = await pool.query(
        `SELECT d.statut, c.travaux_a_la_main AS main FROM devis d JOIN chantiers c ON c.id = d.chantier_id WHERE d.id = $1`,
        [devisId]
      );
      assert.equal(relu.rows[0].statut, "envoye");
      assert.deepEqual(relu.rows[0].main, main, "la liste d'avant le devis a été touchée");

      // **Sa fiche** : le travail ajouté a sa croix, les lignes du devis n'en ont pas.
      await page.goto(`${BASE}/planning`, { waitUntil: "networkidle" });
      await page.waitForTimeout(700);
      const jourPose = (
        await pool.query(`SELECT min(jour)::text AS j FROM creneaux_chantier WHERE chantier_id = $1`, [lui])
      ).rows[0].j as string;
      const carteDuPose = await ouvrirLeJour(jourPose);
      // Seul sur son jour, sa fiche s'ouvre avec lui ; sinon, son nom l'ouvre.
      const ouvrir = carteDuPose.locator('[data-atlas="ouvrir-travaux"]');
      const nom = carteDuPose.locator(`[data-chantier="${lui}"] [data-atlas="nom-du-jour"]`);
      await ouvrir.or(nom).first().waitFor({ timeout: 15_000 });
      if ((await ouvrir.count()) === 0) await nom.click();
      await ouvrir.waitFor({ timeout: 15_000 });
      await ouvrir.click();
      const lignes = carteDuPose.locator('[data-atlas="tache-du-retour"]');
      await lignes.first().waitFor({ timeout: 15_000 });
      assert.equal(await lignes.count(), attendus.length + 1, "la fiche ne montre pas le devis ET le travail ajouté");
      assert.deepEqual(
        await carteDuPose.locator('[data-atlas="enlever-travail"]').evaluateAll((l) => l.map((e) => e.getAttribute("aria-label"))),
        [...enPlusAvant, "Arrosage du massif"].map((t) => `Enlever ${t}`),
        "une ligne du devis porte une croix, ou le travail ajouté n'en a pas"
      );
    } finally {
      await daterLeChantier(pool, lui, null);
      await pool.query(
        `UPDATE chantiers SET date_planifiee = $2, creneau_debut = $3, duree_demi_journees = $4, travaux_en_plus = $5 WHERE id = $1`,
        [lui, avantPose[0].jour, avantPose[0].creneau_debut, avantPose[0].duree_demi_journees, enPlusAvant]
      );
    }
  });

  await cas("une lecture des travaux qui tombe se dit", async () => {
    /*
     * **Une page qui a survécu à son serveur** (`AGENTS.md`) : la lecture des
     * travaux du chantier touché part dans le vide. Le bloc reste caché, et la
     * carte le DIT, au lieu de laisser croire que ce chantier n'en a pas.
     */
    await page.goto(`${BASE}/planning`, { waitUntil: "networkidle" });
    await page.waitForTimeout(700);
    const jourE = await jourLibre();
    const carte = await ouvrirLeJour(jourE);
    await carte.locator('[data-atlas="ajouter"]').click();
    await page.waitForTimeout(400);
    assert.ok((await carte.locator("[data-qui]").count()) > 0, "aucun chantier n'attend un jour : rien n'est mesuré");
    const coupe = (route: Route) =>
      route.request().method() === "POST" && "next-action" in route.request().headers()
        ? route.abort()
        : route.continue();
    await page.route("**/*", coupe);
    try {
      await carte.locator("[data-qui]").first().click();
      const refus = carte.locator('[data-atlas="refus-du-geste"]');
      await refus.waitFor({ timeout: 10_000 });
      assert.match(await refus.innerText(), /Ses travaux à faire ne sont pas arrivés/, "la lecture tombée ne se dit pas");
      assert.equal(await carte.locator('[data-atlas="client-travail"]').count(), 0, "le bloc s'offre sur une liste non lue");
    } finally {
      await page.unroute("**/*", coupe);
    }
    await carte.locator('[data-atlas="annuler-ajout"]').click();
  });

  await cas("« Autre chose » bloque du temps qui n'est pas un client", async () => {
    // **Sa réponse du 10 septembre 2026** à la question que sa correction avait
    // ouverte : un rendez-vous à la banque, une livraison, une formation
    // prennent une demi-journée comme le reste. Aucun client, aucune fiche.
    const carte = await ouvrirLeJour(jour);
    await carte.locator('[data-atlas="ajouter"]').click();
    await page.waitForTimeout(300);
    assert.ok(
      (await carte.locator('[data-atlas="voie-temps"]').count()) >= 1,
      "l'onglet « Autre chose » manque : ce qui n'est pas un client n'a nulle part où aller"
    );
    await carte.locator('[data-atlas="voie-temps"]').click();
    await page.waitForTimeout(300);
    // **Aucune recherche de client ici** : chercher un homonyme à « Banque »,
    // puis proposer de lui créer une fiche, serait le chemin de l'autre voie.
    assert.equal(
      await carte.locator('[data-atlas="nom-du-client"]').count(),
      0,
      "la voie du temps demande un client : c'est le chemin d'à côté"
    );
    await carte.locator('[data-atlas="quoi-cest"]').fill(BANQUE);
    await carte.locator('[data-atlas="quand-poser"][data-quand="matin"]').click();
    await carte.locator('[data-atlas="poser-le-temps"]').click();

    const lu = async () => {
      const { rows } = await pool.query(
        `SELECT id, date_planifiee::text AS jour, client_id, duree_demi_journees AS duree
           FROM chantiers WHERE nom = $1 AND deleted_at IS NULL`,
        [BANQUE]
      );
      return rows[0];
    };
    // **On attend le chantier POSÉ, pas seulement créé.** Le geste crée le
    // chantier puis le pose en deux transactions : lire entre les deux voyait
    // une date vide et accusait le produit d'un défaut qu'il n'a pas (vu le
    // 15 septembre 2026, quand poser s'est mis à faire suivre les équipes).
    let ligne = await lu();
    for (let i = 0; i < 40 && !ligne?.jour; i++) {
      await page.waitForTimeout(250);
      ligne = await lu();
    }
    assert.ok(ligne, "rien n'a été bloqué : le geste n'a rien écrit");
    assert.equal(ligne.jour, jour, "le temps n'est pas pris sur le jour touché");
    assert.equal(ligne.client_id, null, "une fiche client a été créée pour un rendez-vous à la banque");
    assert.equal(ligne.duree, 1, "« Matin » a pris autre chose qu'une demi-journée");

    const clients = await pool.query(`SELECT count(*) AS n FROM clients WHERE nom = $1`, [BANQUE]);
    assert.equal(Number(clients.rows[0].n), 0, "un client porte le nom du rendez-vous");
  });

  await cas("« Autre chose » note un client facturé ailleurs EN ENTIER, sans lui créer de fiche", async () => {
    // **Sa demande du 8 novembre 2026**, photo de la fiche d'intervention à
    // l'appui : un client qui passera par une autre plateforme (Unipros) pour
    // être facturé, mais qu'il veut sur son planning. *« Quand on clique sur
    // Autre chose, on note le nom du client, et en dessous son adresse, son
    // numéro de téléphone ; et une case travaux à faire tout de suite. »* Puis :
    // *« est-ce que ça va pas créer de fiches clients ? »* Non, et c'est ce que
    // ce cas compte, sur TOUTE la table, avant et après.
    const avant = Number((await pool.query(`SELECT count(*) AS n FROM clients`)).rows[0].n);
    const carte = await ouvrirLeJour(jour);
    await carte.locator('[data-atlas="ajouter"]').click();
    await page.waitForTimeout(300);
    await carte.locator('[data-atlas="voie-temps"]').click();
    await page.waitForTimeout(300);
    await carte.locator('[data-atlas="quoi-cest"]').fill(FACTURE_AILLEURS);
    await carte.locator('[data-atlas="temps-adresse"]').fill("4 rue des Tilleuls, 44120 Vertou");
    await carte.locator('[data-atlas="temps-telephone"]').fill("06 41 22 87 10");
    for (const travail of ["Taille de la haie", "Évacuation des déchets verts"]) {
      await carte.locator('[data-atlas="temps-travail"]').fill(travail);
      await carte.locator('[data-atlas="temps-ajouter-travail"]').click();
    }
    assert.equal(
      await carte.locator('[data-atlas="temps-travail-ecrit"]').count(),
      2,
      "les deux travaux écrits ne se voient pas avant de poser"
    );
    assert.match(
      await carte.innerText(),
      /pas de devis ni de facture dans Cause/,
      "rien ne prévient que ce client ne se facture pas ici"
    );
    await carte.locator('[data-atlas="quand-poser"][data-quand="apres_midi"]').click();
    await carte.locator('[data-atlas="poser-le-temps"]').click();

    const lu = async () =>
      (
        await pool.query(
          `SELECT client_id, date_planifiee::text AS jour, adresse_chantier, telephone, travaux_a_la_main
             FROM chantiers WHERE nom = $1 AND deleted_at IS NULL`,
          [FACTURE_AILLEURS]
        )
      ).rows[0];
    let ligne = await lu();
    for (let i = 0; i < 40 && !ligne?.jour; i++) {
      await page.waitForTimeout(250);
      ligne = await lu();
    }
    assert.ok(ligne, "rien n'a été posé : le geste n'a rien écrit");
    assert.equal(ligne.client_id, null, "une fiche client est attachée au chantier");
    assert.equal(ligne.adresse_chantier, "4 rue des Tilleuls, 44120 Vertou", "l'adresse n'est pas sur le chantier");
    assert.equal(ligne.telephone, "06 41 22 87 10", "le téléphone n'est pas sur le chantier");
    assert.deepEqual(
      ligne.travaux_a_la_main,
      ["Taille de la haie", "Évacuation des déchets verts"],
      "les travaux à faire ne sont pas sur la fiche d'intervention"
    );
    const apres = Number((await pool.query(`SELECT count(*) AS n FROM clients`)).rows[0].n);
    assert.equal(apres, avant, `${apres - avant} fiche(s) client née(s) d'« Autre chose »`);

    // **Le geste du patron jusqu'au bout** : la fiche d'intervention appelle
    // ce numéro, sans fiche client derrière (`CLAUDE.md` §5 quater).
    const carteApres = await ouvrirLeJour(jour);
    await carteApres.locator('[data-atlas="nom-du-jour"]', { hasText: FACTURE_AILLEURS }).click();
    const feuille = page.locator('[data-atlas="feuille"]', { hasText: FACTURE_AILLEURS });
    await feuille.waitFor({ state: "visible", timeout: 15_000 });
    const liens = await feuille.locator("a").evaluateAll((n) =>
      n.map((e) => (e as HTMLAnchorElement).getAttribute("href") ?? "")
    );
    assert.ok(
      liens.some((h) => h.startsWith("tel:") && h.replace(/\D/g, "").endsWith("641228710")),
      `« Appeler le client » n'appelle pas ce numéro : ${JSON.stringify(liens)}`
    );
    assert.ok(liens.some((h) => h.startsWith("https://waze.com/")), "Waze ne mène pas à son adresse");
  });

  // **On rend la base comme on l'a trouvée** : ces chantiers occupent des
  // jours que les autres suites cherchent libres (`CLAUDE.md` §5).
  const { rows: aRendre } = await pool.query<{ id: string }>(
    `SELECT c.id FROM chantiers c
      WHERE c.nom = ANY($1::text[])
         OR c.client_id IN (SELECT id FROM clients WHERE nom = $2)`,
    [[BANQUE, JOURNEE, FACTURE_AILLEURS], INCONNUE]
  );
  for (const { id } of aRendre) {
    await daterLeChantier(pool, id, null);
    await pool.query(`UPDATE chantiers SET creneau_debut = NULL, deleted_at = now() WHERE id = $1`, [id]);
  }

  await navigateur.close();
  await pool.end();
  if (echecs > 0) {
    console.error(`\n❌ Bloquer sans devis — ${echecs} échec(s).`);
    process.exit(1);
  }
  console.log("\n✅ Un client se pose sur un jour, sans devis — et sa fiche se crée.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
