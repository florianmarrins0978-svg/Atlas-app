// « Travaux à faire », joué à l'écran — le bandeau qui se déplie, et le retour
// qui part chaque soir.
//
// ═══════════════════════════════════════════════════════════════════════════
// **CE QUE CETTE SUITE TIENT, ET QU'AUCUNE AUTRE NE PEUT VOIR.**
//
// La règle du rappel est éprouvée sans base (`test-retour-intervention.ts`), et
// les retours en base (`test-retour-intervention-db.ts`). Les deux resteraient
// vertes si les lignes du devis s'étalaient de nouveau sur le planning, si le
// bandeau ne s'ouvrait pas, si « Envoyer le retour du jour » se refusait sans
// photo, ou si le second envoi n'apparaissait pas comme un second retour.
//
// **Ses décisions du 19 et du 20 septembre 2026 sont ici, et nulle part
// ailleurs** (`appli/fiche-intervention-sixieme.html`, codée sur son « tu peux
// coder exactement cette planche ») :
//
// · *« un devis de trois pages, ça va faire trop long sur le planning si c'est
//   visible tout le temps »* — les lignes vivent dans le bandeau, fermé ;
// · *« il faut qu'on puisse l'envoyer même si on ne met pas de photo ou si
//   tout n'est pas coché »* — le retour part avec ce qu'il a ;
// · *« un chantier de 8 jours, il faut pouvoir faire plusieurs retours
//   d'intervention jour après jour »* — le second envoi est un second retour ;
// · *« marque quelque chose pour qu'on comprenne que c'est à retrouver dans la
//   catégorie Terminés, dans Retour d'intervention »* — et sans point ;
// · *« le contour de la fiche en doré, celui de l'appli »* — le même or que
//   « une journée », mesuré, pas supposé.

import assert from "node:assert/strict";
import { jourDuPatron } from "./_jour-e2e";
import { daterLeChantier } from "./_dater-chantier-e2e";
import { Pool } from "pg";
import { lancerNavigateur } from "./e2e-browser";
import { ADRESSE } from "./_adresse";
import { jpegDeTaille } from "./_images-temoins";
import { tachesDuDevis, travauxAffiches } from "../src/lib/taches-du-devis";
import { nombreAccorde } from "../src/lib/accord";

const BASE = ADRESSE;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const LIGNE = "[data-atlas='ligne-planifiee']";
const FEUILLE = "[data-atlas='feuille']";
const OUVRIR = "[data-atlas='ouvrir-travaux']";
const COMPTE = "[data-atlas='compte-des-travaux']";
const TACHE = "[data-atlas='tache-du-retour']";
const ENVOYER = "[data-atlas='envoyer-le-retour']";
const ENVOYE = "[data-atlas='retour-envoye']";
const PHOTO_DU_RETOUR = "[data-atlas='photo-du-retour']";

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

async function main() {
  console.log("=== Travaux à faire — le bandeau, et le retour du jour ===\n");

  // Un chantier de la journée, sans retour : c'est l'état du matin. **Choisi
  // par LA règle de l'écran** (`tachesDuDevis`), jamais par la seule présence
  // d'une ligne : la suite du suivi des devis laisse un devis parti qui ne
  // porte que « Main d'œuvre », et l'écran n'en fait aucune case. Le devis lu
  // est l'envoyé le plus récent, celui que la feuille imprime (`devisÀImprimer`,
  // `repositories/devis.ts`). **Les cases attendues se comptent par la même
  // règle**, jamais par un compte de lignes : la main d'œuvre, le camion ou le
  // déplacement ne donnent pas de case (sa demande du 6 novembre 2026), et le
  // jeu de démonstration en porte (« Forfait déplacement »). **Et les travaux
  // en plus du devis suivent** (sa règle du 26 décembre 2026) : la fiche en
  // ajoute derrière ses lignes, l'écran les montre, la règle les compte.
  type LigneLue = { libelle: string; quantite: string; unite: string | null; mainDoeuvre: boolean };
  const { rows: candidats } = await pool.query<{ id: string; nom: string; lignes: LigneLue[]; en_plus: string[] }>(
    `SELECT c.id, c.nom, c.travaux_en_plus AS en_plus,
            json_agg(json_build_object('libelle', l.libelle, 'quantite', l.quantite::text, 'unite', l.unite,
                                       'mainDoeuvre', l.main_doeuvre) ORDER BY l.ordre) AS lignes
       FROM chantiers c
       JOIN LATERAL (SELECT d.id FROM devis d WHERE d.chantier_id = c.id AND d.statut = 'envoye'
                      ORDER BY d.numero_version DESC LIMIT 1) d ON true
       JOIN lignes_devis l ON l.devis_id = d.id
      WHERE c.deleted_at IS NULL AND c.termine_at IS NULL
      GROUP BY c.id, c.nom, c.created_at, c.travaux_en_plus
      ORDER BY c.created_at DESC`
  );
  const affiches = (c: (typeof candidats)[number]) =>
    travauxAffiches({ envoye: tachesDuDevis(c.lignes), brouillon: null, aLaMain: [], enPlus: c.en_plus });
  const choisi = candidats.find((c) => affiches(c).duDevis > 0);
  assert.ok(choisi, "aucun chantier dont le devis envoyé porte un travail à cocher");
  const chantierId = choisi.id;
  const chantierNom = choisi.nom;
  const nombreDeLignes = affiches(choisi).taches.length;
  // **LE JOUR DU PATRON, PAS CELUI DE POSTGRESQL** (`_jour-e2e.ts`) : entre
  // minuit et deux heures chez lui, `CURRENT_DATE` est encore la veille.
  await daterLeChantier(pool, chantierId, jourDuPatron(), { moment: "matin", demiJournees: 2 });
  await pool.query(`DELETE FROM retours_intervention WHERE chantier_id = $1`, [chantierId]);
  // **Ce qu'il a photographié en créant la fiche** : vu AVANT le travail.
  await pool.query(`DELETE FROM photos WHERE storage_key LIKE $1`, [`chantiers/${chantierId}/photos/e2e-fiche%`]);
  await pool.query(
    `INSERT INTO photos (entreprise_id, chantier_id, storage_key, mime_type, taille_octets, checksum)
     SELECT c.entreprise_id, c.id, $2, 'image/jpeg', 10, $3 FROM chantiers c WHERE c.id = $1`,
    [chantierId, `chantiers/${chantierId}/photos/e2e-fiche.jpg`, "f".repeat(64)]
  );

  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({ viewport: { width: 390, height: 844 } });
  const page = await contexte.newPage();

  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 30_000 });

  async function ouvrirLaFiche() {
    // **SA ligne, pas la première du jour.** D'autres suites posent leurs
    // chantiers sur le même jour ; cliquer la première ligne ouvrait parfois la
    // fiche d'un voisin, et le retour partait sur lui — rouge sans défaut.
    // Sans `?chantier=` : ce paramètre ouvre un tiroir par-dessus la journée,
    // qui intercepte le clic. Le chantier est posé sur AUJOURD'HUI, et c'est
    // là que le planning s'ouvre.
    await page.goto(`${BASE}/planning`, { waitUntil: "networkidle" });
    // Les sept jours se lisent d\'office sous le mois depuis sa planche du
    // 25 octobre 2026 : plus de mot « La semaine » à toucher.
    const ligne = page.locator(`${LIGNE}:has-text("${chantierNom}")`).first();
    await ligne.waitFor({ state: "visible", timeout: 20_000 });
    await ligne.click();
    await page.locator(FEUILLE).first().waitFor({ state: "visible", timeout: 20_000 });
    await page.locator(OUVRIR).waitFor({ state: "visible", timeout: 20_000 });
  }

  await ouvrirLaFiche();

  await cas("FERMÉ, le bandeau dit COMBIEN et ne montre pas les lignes du devis", async () => {
    const compte = (await page.locator(COMPTE).innerText()).trim();
    // « travai » ne reconnaissait que « travail » : avec deux cases, « 2 travaux »
    // échouait, et seul un chantier à une case laissait la suite verte.
    assert.equal(compte, nombreAccorde(nombreDeLignes, "travail", "travaux"), `le compte dit « ${compte} »`);
    assert.equal(await page.locator(TACHE).count(), 0, "les lignes du devis s'étalent sur le planning");
    const texte = await page.locator(FEUILLE).innerText();
    assert.match(texte, /Travaux à faire/);
    assert.doesNotMatch(texte, /Fin de chantier/, "l'ancien nom du bandeau est encore là");
    assert.equal(await page.locator(ENVOYE).count(), 0, "un chantier sans retour s'annonce déjà envoyé");
  });

  await cas("LE CONTOUR DE LA FICHE EST DU MÊME OR QUE « UNE JOURNÉE » — mesuré", async () => {
    // Sa question du 19 au soir : *« j'ai l'impression que c'est pas le même
    // doré que pour "une journée" »*. C'était le même ; un trait fin paraissait
    // plus pâle, d'où les 2 px. On compare les couleurs CALCULÉES, pas les
    // jetons du code.
    const contour = await page.locator(FEUILLE).first().evaluate((e) => {
      const s = getComputedStyle(e);
      return { couleur: s.borderTopColor, largeur: s.borderTopWidth };
    });
    const duree = await page.locator("[data-atlas='duree-planifiee']").first().evaluate((e) => getComputedStyle(e).color);
    assert.equal(contour.largeur, "2px", `le contour fait ${contour.largeur}`);
    assert.equal(contour.couleur, duree, `contour ${contour.couleur}, « une journée » ${duree}`);
  });

  await cas("« Ouvrir le devis sans les prix » est en NOIR, pas ton sur ton avec le contour", async () => {
    const lien = page.locator("[data-atlas='pdf-sans-prix']");
    await lien.waitFor({ state: "visible", timeout: 15_000 });
    assert.equal((await lien.innerText()).trim(), "Ouvrir le devis sans les prix");
    const couleur = await lien.evaluate((e) => getComputedStyle(e).color);
    const contour = await page.locator(FEUILLE).first().evaluate((e) => getComputedStyle(e).borderTopColor);
    assert.notEqual(couleur, contour, `le lien a la couleur du contour (${couleur})`);
  });

  await cas("SES PHOTOS NE SONT PLUS SUR LA FICHE — elles sont dans la fiche de sécurité", async () => {
    // **Sa demande du 22 septembre 2026** : *« pas besoin d'avoir les photos à
    // cet endroit, elles sont déjà présentes dans la fiche de sécurité »*. Ce
    // contrôle réclamait l'inverse depuis le 9 septembre ; on l'adapte, on ne
    // remet pas ce qu'il a fait retirer (`CLAUDE.md` §5 bis).
    //
    // **Et l'on vérifie que ce qui les remplace est bien là** : constater une
    // absence ne prouverait rien si la rangée avait simplement déménagé nulle
    // part. La fiche de sécurité, elle, lit les MÊMES photos du chantier.
    await page.locator(FEUILLE).first().waitFor({ state: "visible", timeout: 15_000 });
    assert.equal(
      await page.locator("[data-atlas='photo-du-chantier']").count(),
      0,
      "la rangée des photos est revenue au-dessus de la fiche de sécurité"
    );
    assert.ok(
      await page.locator("[data-atlas='fiche-de-securite']").first().isVisible(),
      "la porte de la fiche de sécurité n'est pas sur la feuille : les photos ne sont plus nulle part"
    );
  });

  await cas("OUVERT, les lignes du devis sont les cases — autant que le devis en porte", async () => {
    await page.locator(OUVRIR).click();
    await page.locator(TACHE).first().waitFor({ state: "visible", timeout: 20_000 });
    assert.equal(await page.locator(TACHE).count(), nombreDeLignes);
    assert.ok(await page.locator("[data-atlas='ajouter-photo-retour']").isVisible(), "pas de « + » pour une photo");
    assert.ok(await page.locator(ENVOYER).isEnabled(), "« Envoyer le retour du jour » est refusé alors que rien n'est exigé");
  });

  await cas("LE RETOUR PART SANS PHOTO ET SANS RIEN COCHER, et dit OÙ le retrouver", async () => {
    await page.locator(ENVOYER).click();
    await page.locator(ENVOYE).waitFor({ state: "visible", timeout: 25_000 });
    const dit = (await page.locator(ENVOYE).innerText()).replace(/\n/g, " ");
    assert.match(dit, /Retour du jour envoyé/);
    assert.match(dit, /Terminés, Retour d'intervention/, "le bloc ne dit pas où le retrouver");
    assert.doesNotMatch(dit, /·/, "le point qu'il refuse est revenu");
    const { rows: r } = await pool.query(`SELECT count(*)::int AS n FROM retours_intervention WHERE chantier_id = $1`, [chantierId]);
    assert.equal(Number(r[0].n), 1, "le retour n'est pas en base");
  });

  await cas("LE LENDEMAIN : le bandeau se rouvre, une case cochée, un SECOND retour part", async () => {
    await page.locator(OUVRIR).click();
    await page.locator(TACHE).first().waitFor({ state: "visible", timeout: 20_000 });
    await page.locator(TACHE).first().click();
    // **Le compte se relit une fois la case PEINTE cochée**, jamais dans le
    // même souffle que le clic : on mesure l'écran, pas l'intention.
    await page.waitForFunction(
      (s) => document.querySelector(s)?.getAttribute("aria-pressed") === "true",
      TACHE,
      { timeout: 10_000 }
    );
    const compte = (await page.locator(COMPTE).innerText()).trim();
    // Un devis d'une seule ligne cochée, c'est « tout est fait » — le jeu de
    // démonstration en porte selon les suites jouées avant celle-ci.
    const attendu = nombreDeLignes === 1 ? /^Tout est fait$/ : /^1 sur \d+ fait$/;
    assert.match(compte, attendu, `le compte dit « ${compte} » et non ${attendu}`);
    await page.locator(ENVOYER).click();
    await page.waitForFunction(
      (s) => /2 retours envoyés/.test(document.querySelector(s)?.textContent ?? ""),
      ENVOYE,
      { timeout: 25_000 }
    );
    const { rows: r } = await pool.query(
      `SELECT count(*)::int AS n FROM retours_intervention WHERE chantier_id = $1`,
      [chantierId]
    );
    assert.equal(Number(r[0].n), 2, "le second envoi a écrasé le premier au lieu d'en créer un second");
  });

  await cas("APRÈS RECHARGEMENT : les deux retours se lisent, et la case cochée hier l'est encore", async () => {
    await ouvrirLaFiche();
    await page.locator(ENVOYE).waitFor({ state: "visible", timeout: 20_000 });
    assert.match((await page.locator(ENVOYE).innerText()).replace(/\n/g, " "), /2 retours envoyés/);
    await page.locator(OUVRIR).click();
    await page.locator(TACHE).first().waitFor({ state: "visible", timeout: 20_000 });
    assert.equal(
      await page.locator(TACHE).first().getAttribute("aria-pressed"),
      "true",
      "la case cochée hier est revenue vide : il devrait tout recocher le soir 3"
    );
  });

  // ─── PLUSIEURS PHOTOS D'UN COUP — sa demande du 20 septembre 2026 ──────────
  //
  // *« J'ouvre la photothèque et j'en sélectionne plusieurs »*, avec un
  // plafond. Le sélecteur est celui du téléphone ; ce qui se mesure ici, c'est
  // ce qui en sort : autant de vignettes que de photos choisies, toutes
  // cochées, et le compte sous le plafond du retour.
  await cas("TROIS PHOTOS CHOISIES D'UN COUP arrivent toutes, cochées, et le compte dit « 3/10 »", async () => {
    const avant = await page.locator(PHOTO_DU_RETOUR).count();
    await page.locator("[data-atlas='travaux-a-faire'] input[type=file]").setInputFiles(
      [1, 2, 3].map((n) => ({ name: `photo-${n}.jpg`, mimeType: "image/jpeg", buffer: Buffer.from(jpegDeTaille(2048)) }))
    );
    await page.waitForFunction(
      ([s, n]) => document.querySelectorAll(s).length === n,
      [PHOTO_DU_RETOUR, avant + 3] as [string, number],
      { timeout: 30_000 }
    );
    const cochees = await page.locator(`${PHOTO_DU_RETOUR}[aria-pressed='true']`).count();
    assert.equal(cochees, 3, `${cochees} photo(s) cochée(s) sur les trois ajoutées`);
    assert.equal((await page.locator("[data-atlas='compte-photos-retour']").innerText()).trim(), "3/10");
  });

  // ─── LA PHOTO S'OUVRE EN GRAND — sa capture du 28 septembre 2026 ──────────
  //
  // *« Impossible de cliquer pour voir les photos et pouvoir les faire défiler
  // comme on a déjà mis en place. »* Toucher une vignette la décochait : elle
  // ouvre maintenant la visionneuse commune, et c'est DEDANS qu'on la joint ou
  // non au retour.
  await cas("TOUCHER UNE VIGNETTE L'OUVRE EN GRAND, on feuillette, et l'on y choisit de la joindre", async () => {
    // **La rangée qui déborde se FABRIQUE ici** (batterie commune du 28
    // septembre 2026). Le cas comptait sur les photos laissées par ses
    // exécutions précédentes : joué en boucle dans une session, il en trouvait
    // assez ; sur une base neuve, quatre, et il refusait de conclure. Cinq de
    // plus, et les trois d'avant : huit au retour, sous le plafond de dix.
    const avant = await page.locator(PHOTO_DU_RETOUR).count();
    await page.locator("[data-atlas='travaux-a-faire'] input[type=file]").setInputFiles(
      [4, 5, 6, 7, 8].map((k) => ({ name: `photo-${k}.jpg`, mimeType: "image/jpeg", buffer: Buffer.from(jpegDeTaille(2048)) }))
    );
    await page.waitForFunction(
      ([s, total]) => document.querySelectorAll(s).length === total,
      [PHOTO_DU_RETOUR, avant + 5] as [string, number],
      { timeout: 30_000 }
    );
    // Les photos qu'on vient d'ajouter sont les dernières, et cochées.
    const n = await page.locator(PHOTO_DU_RETOUR).count();
    const vignette = page.locator(PHOTO_DU_RETOUR).nth(n - 3);
    assert.equal(await vignette.getAttribute("aria-pressed"), "true", "la photo ajoutée n'est pas cochée au départ");
    await vignette.click();
    await page.locator("[data-atlas='photo-en-grand']").waitFor({ state: "visible", timeout: 10_000 });
    assert.equal(
      await vignette.getAttribute("aria-pressed"),
      "true",
      "toucher la vignette l'a décochée au lieu de l'ouvrir"
    );
    const rang = page.locator("[data-atlas='rang-de-la-photo']");
    assert.equal((await rang.innerText()).trim(), `${n - 2} / ${n}`);

    // **LA RANGÉE TIENT DANS L'ÉCRAN, ET ELLE DÉFILE** (même soir) : centrée
    // et sans bornes, elle débordait des deux côtés passé six photos, et les
    // premières ne se touchaient plus. Mesuré sur une rangée qui déborde
    // vraiment, sans quoi le contrôle ne prouve rien.
    assert.ok(n >= 8, `${n} photo(s) seulement : la rangée ne peut pas déborder, rien à mesurer`);
    const largeurEcran = page.viewportSize()!.width;
    const rangee = await page.locator("[data-atlas='rangee-des-photos']").evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { gauche: r.left, droite: r.right, visible: el.clientWidth, totale: el.scrollWidth };
    });
    assert.ok(
      rangee.gauche >= 0 && rangee.droite <= largeurEcran,
      `la rangée sort de l'écran : de ${Math.round(rangee.gauche)} à ${Math.round(rangee.droite)} px sur ${largeurEcran}`
    );
    assert.ok(rangee.totale > rangee.visible, "la rangée ne défile pas : ses vignettes ont été écrasées");
    const vignettes = page.locator("[data-atlas='vignette-de-la-rangee']");
    const largeurVignette = (await vignettes.first().boundingBox())?.width ?? 0;
    assert.ok(largeurVignette >= 55, `une vignette de la rangée ne fait que ${Math.round(largeurVignette)} px`);
    const courante = await vignettes.nth(n - 3).boundingBox();
    assert.ok(
      courante && courante.x >= 0 && courante.x + courante.width <= largeurEcran,
      "la vignette de la photo ouverte n'est pas dans l'écran"
    );
    await vignettes.first().click();
    assert.equal((await rang.innerText()).trim(), `1 / ${n}`, "la première vignette de la rangée ne se touche pas");
    await vignettes.nth(n - 3).click();
    assert.equal((await rang.innerText()).trim(), `${n - 2} / ${n}`);
    await page.getByRole("button", { name: "Photo suivante" }).click();
    assert.equal((await rang.innerText()).trim(), `${n - 1} / ${n}`, "le chevron ne feuillette pas");

    const suivante = page.locator(PHOTO_DU_RETOUR).nth(n - 2);
    const joindre = page.locator("[data-atlas='joindre-photo-du-retour']");
    assert.equal((await joindre.textContent())?.trim(), "Ne pas joindre");
    await joindre.click();
    assert.equal((await joindre.textContent())?.trim(), "Joindre");
    assert.equal(await suivante.getAttribute("aria-pressed"), "false");
    await joindre.click();
    assert.equal(await suivante.getAttribute("aria-pressed"), "true");

    await page.getByRole("button", { name: "Fermer" }).click();
    await page.locator("[data-atlas='photo-en-grand']").waitFor({ state: "detached", timeout: 10_000 });
  });

  // ─── LE RETOUR ENVOYÉ SE MODIFIE — sa demande du 25 septembre 2026 ────────
  //
  // *« Juste en recliquant sur le bouton 1 retour envoyé, ça rouvre la même
  // rubrique, je modifie, je renvoie, et ça modifie le retour envoyé, ça n'en
  // envoie pas un deuxième ! »*
  await cas("UN APPUI SUR « 2 retours envoyés » ROUVRE LE DERNIER, et le renvoyer le RÉÉCRIT", async () => {
    await page.locator(ENVOYE).click();
    await page.locator(ENVOYER).waitFor({ state: "visible", timeout: 20_000 });
    await page.waitForFunction((s) => document.querySelector(s)?.textContent === "Renvoyer le retour", ENVOYER, {
      timeout: 10_000,
    });
    await page.locator("[data-atlas='a-signaler']").fill("portail à reprendre");
    await page.locator(ENVOYER).click();
    await page.waitForFunction(
      (s) => document.querySelector(s)?.getAttribute("aria-expanded") === "false",
      ENVOYE,
      { timeout: 25_000 }
    );
    const { rows: r } = await pool.query(
      `SELECT a_signaler FROM retours_intervention WHERE chantier_id = $1 ORDER BY pose_le DESC`,
      [chantierId]
    );
    assert.equal(r.length, 2, `${r.length} retours en base : la modification en a envoyé un de plus`);
    assert.equal(r[0].a_signaler, "portail à reprendre", "le dernier retour n'a pas été réécrit");
    assert.match((await page.locator(ENVOYE).innerText()).replace(/\n/g, " "), /2 retours envoyés/);

    // Rouvert, il montre ce qui est parti, pas un écran vierge.
    await page.locator(ENVOYE).click();
    await page.waitForFunction(
      (s) => (document.querySelector(s) as HTMLTextAreaElement | null)?.value === "portail à reprendre",
      "[data-atlas='a-signaler']",
      { timeout: 10_000 }
    );
  });

  // *« Lorsque le jour 1 est passé on ne peut plus le modifier, la
  // modification peut se faire seulement lorsque c'est le jour actuel. »*
  await cas("LE LENDEMAIN, « 2 retours envoyés » NE ROUVRE PLUS rien : le retour du jour part de la barre", async () => {
    await pool.query(
      `UPDATE retours_intervention SET pose_le = pose_le - interval '30 hours' WHERE chantier_id = $1`,
      [chantierId]
    );
    await ouvrirLaFiche();
    await page.locator(ENVOYE).waitFor({ state: "visible", timeout: 20_000 });
    assert.equal(await page.locator(ENVOYE).getAttribute("data-modifiable"), "false", "le retour d'hier se rouvre encore");
    assert.equal(await page.locator(ENVOYE).isEnabled(), false);
    await page.locator(OUVRIR).click();
    await page.waitForFunction((s) => document.querySelector(s)?.textContent === "Envoyer le retour du jour", ENVOYER, {
      timeout: 20_000,
    });
    await page.locator(ENVOYER).click();
    await page.waitForFunction(
      (s) => /3 retours envoyés/.test(document.querySelector(s)?.textContent ?? ""),
      ENVOYE,
      { timeout: 25_000 }
    );
    // Celui qui vient de partir, lui, se modifie : il est d'aujourd'hui.
    assert.equal(await page.locator(ENVOYE).getAttribute("data-modifiable"), "true");
  });

  // Sa plainte du 26 septembre 2026, sur la fiche de Julien ouverte au lundi
  // 28 : *« je peux pas envoyer un retour d'intervention, ça devait pas être
  // réglé ? »*. Le retour parti le jour même ne se rouvrait que depuis la
  // journée d'aujourd'hui du planning : ailleurs, le bloc restait mort.
  await cas("ENVOYÉ AUJOURD'HUI, il se rouvre aussi depuis une AUTRE journée du planning", async () => {
    // Une autre journée du MÊME mois : le calendrier affiché est celui du mois.
    const [a, m, j] = jourDuPatron().split("-").map(Number);
    const autre = new Date(Date.UTC(a, m - 1, j === 1 ? 2 : j - 1)).toISOString().slice(0, 10);
    await daterLeChantier(pool, chantierId, autre);
    await page.goto(`${BASE}/planning`, { waitUntil: "networkidle" });
    await page.locator(`[data-jour='${autre}']`).first().click();
    // **Dans la carte du jour, plus dans la liste du bas** : depuis sa réponse
    // « la B » du 7 octobre 2026, un jour ouvert retire la liste. La feuille
    // s'ouvre seule sous son chantier ; sinon, son nom l'ouvre.
    const carte = page.locator(`[data-atlas="carte-jour"]`).first();
    await carte.waitFor({ state: "visible", timeout: 20_000 });
    const nom = carte.locator(`[data-atlas="bloc-chantier"][data-chantier="${chantierId}"] [data-atlas="nom-du-jour"]`);
    await nom.waitFor({ state: "visible", timeout: 20_000 });
    if ((await nom.getAttribute("aria-expanded")) !== "true") await nom.click();
    await page.locator(ENVOYE).waitFor({ state: "visible", timeout: 20_000 });
    assert.equal(
      await page.locator(ENVOYE).getAttribute("data-modifiable"),
      "true",
      `depuis le ${autre}, le retour d'aujourd'hui ne se rouvre pas`
    );
    await page.locator(ENVOYE).click();
    await page.waitForFunction((s) => document.querySelector(s)?.textContent === "Renvoyer le retour", ENVOYER, {
      timeout: 20_000,
    });
  });

  await pool.end();
  await navigateur.close();
  console.log(`\n${echecs === 0 ? "✅" : "❌"} Travaux à faire — ${echecs} échec(s).`);
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end().catch(() => {});
  process.exit(1);
});
