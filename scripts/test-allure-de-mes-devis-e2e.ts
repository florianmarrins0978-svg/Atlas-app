// L'ALLURE DE SES DEVIS, DE L'ÉCRAN JUSQU'AU PDF QUE SON CLIENT TÉLÉCHARGE.
//
// **Sa demande du 23 août 2026 :** *« il faudrait que l'utilisateur puisse avoir
// un endroit dédié à la modification de son devis. S'il veut rajouter son logo,
// changer la typographie, changer le fond de page. »* Puis ses bornes : **B**
// (dans « Devis & factures »), **juste pour devis et facture**, *« une
// dizaine »* de typographies, et *« les réglages actuels doivent être par
// défaut »*.
//
// **CE QUE CETTE SUITE TIENT, ET QU'AUCUNE AUTRE NE VERRAIT.**
// `test-allure-documents.ts` éprouve la règle sans base, `test-allure-pdf.ts`
// éprouve le document sans écran, `test-allure-documents-db.ts` éprouve les
// colonnes sans navigateur. Chacune resterait verte si l'écran n'enregistrait
// rien. C'est le FIL qui compte : il choisit, et son devis change.
//
// **Et surtout : l'écran ne doit pas MENTIR.** Le 24 août, il proposait neuf
// typographies qu'aucune n'était chargée — « Playfair Display » s'affichait en
// Georgia. Vu à la capture, jamais par un test ; d'où le contrôle de largeur
// plus bas, qui compare la même phrase dans deux polices.
//
// Usage : npm run test:e2e -- --seulement allure-de-mes-devis
import assert from "node:assert/strict";
import { Pool } from "pg";
import { mkdirSync } from "node:fs";
import { lancerNavigateur } from "./e2e-browser";
import { creerPuisFiche } from "./_creer-chantier-e2e";
import { TYPOGRAPHIES } from "../src/lib/allure-documents";
import { ADRESSE } from "./_adresse";
import { allureReglee, valider } from "./_allures-e2e";

const CAPTURES = process.env.CAPTURES_E2E ?? "/tmp/captures-atlas";
const BASE = ADRESSE;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

let echecs = 0;
const cas = async (nom: string, verifier: () => Promise<void>) => {
  try {
    await verifier();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
};

/** Attend que la BASE porte la valeur, jamais un délai fixe. */
async function attendreEnBase<T>(lire: () => Promise<T>, tient: (v: T) => boolean, msMax = 20_000) {
  const fin = Date.now() + msMax;
  let dernier = await lire();
  while (!tient(dernier) && Date.now() < fin) {
    await new Promise((r) => setTimeout(r, 200));
    dernier = await lire();
  }
  return dernier;
}

const allureEnBase = async () =>
  (
    await pool.query<{ doc_typographie: string | null; doc_fond: string | null; doc_accent: string | null }>(
      `SELECT doc_typographie, doc_fond, doc_accent FROM entreprises ORDER BY created_at LIMIT 1`
    )
  ).rows[0] ?? null;

/** Ce que l'écran a gardé pour ce document, pas encore validé (migration 0253). */
const regle = (document: "devis" | "facture") => allureReglee(pool, document);

async function main() {
  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext();
  const page = await contexte.newPage();

  console.log("=== L'allure de ses devis, de bout en bout ===\n");

  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 30_000 });

  // Un départ connu, sans brouillon ni facture à part.
  await pool.query(`DELETE FROM allures_documents`);
  await pool.query(`UPDATE entreprises SET doc_typographie = NULL, doc_fond = NULL, doc_accent = NULL`);

  await page.goto(`${BASE}/reglages/documents/allure`, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-atlas="typo-merriweather"]', { timeout: 30_000 });

  await cas("le réglage est dans « Devis & factures » — sa réponse B", async () => {
    // **La A aurait été une rubrique à part.** On le prouve par les DEUX bouts :
    // le choix est ici (le `waitForSelector` ci-dessus vient de le voir), et il
    // n'est pas dans « Apparence », qui existait déjà pour ses sept chartes.
    //
    // *Une première version de ce contrôle interdisait la rubrique
    // `/reglages/apparence` elle-même — celle des chartes, qui n'a rien à voir
    // et qui est là depuis le 14 août. Il rougissait sur du code juste
    // (`CLAUDE.md` §5 bis).*
    await page.goto(`${BASE}/reglages/apparence`, { waitUntil: "networkidle" });
    assert.equal(
      await page.locator('[data-atlas^="typo-"]').count(),
      0,
      "le choix de typographie est apparu dans « Apparence » : ce n'est pas là qu'il l'a demandé"
    );
    await page.goto(`${BASE}/reglages/documents/allure`, { waitUntil: "networkidle" });
    await page.waitForSelector('[data-atlas="typo-merriweather"]', { timeout: 30_000 });
  });

  // **Ce que l'écran propose est EXACTEMENT ce que le code offre.**
  //
  // Ce contrôle exigeait « au moins dix » typographies. Le 7 septembre 2026, le
  // patron en a fait retirer quatre — *« tu peux en enlever si tu estimes que
  // certaines sont moches »* — et le contrôle a rougi sur du code juste, pour
  // une demande exaucée. C'est `CLAUDE.md` §5 bis : on adapte le contrôle, on
  // ne remet pas ce qu'il a fait enlever.
  //
  // Un nombre écrit en dur ne défendait rien de toute façon. Ce qui compte est
  // qu'aucune entrée ne se perde entre la liste et l'écran : une police offerte
  // par le code et absente de l'écran, il ne la choisira jamais ; l'inverse est
  // pire encore — il choisirait une police que le PDF ne sait pas embarquer.
  await cas("l'écran propose TOUTES les typographies du code, et rien d'autre", async () => {
    const surLEcran = (await page.locator('[data-atlas^="typo-"]').all()).map((e) =>
      e.getAttribute("data-atlas")
    );
    const clefsAffichees = (await Promise.all(surLEcran)).map((a) => (a ?? "").replace(/^typo-/, "")).sort();
    const clefsDuCode = TYPOGRAPHIES.map((t) => t.clef).sort();
    // Une mesure de zéro n'est pas un succès (`CLAUDE.md` §5).
    assert.ok(clefsDuCode.length > 0, "le code n'offre aucune typographie — rien à comparer");
    assert.deepEqual(
      clefsAffichees,
      clefsDuCode,
      `l'écran montre [${clefsAffichees}] et le code offre [${clefsDuCode}]`
    );
  });

  await cas("LES POLICES SONT VRAIMENT CHARGÉES — l'écran ne montre pas du Georgia", async () => {
    // **Le défaut du 24 août, et il ne se voyait qu'à l'image.** Sans les
    // fichiers servis, les quatre serif retombent toutes sur Georgia et les
    // cinq linéales sur la police de l'appareil : il choisirait « Playfair
    // Display » en regardant autre chose, et découvrirait la vraie sur le devis
    // parti chez son client.
    //
    // On mesure la MÊME phrase dans deux familles : Archivo Narrow est étroite
    // par construction, Merriweather large. Si rien n'est chargé, les deux
    // tombent sur la même police et la même largeur.
    await page.evaluate(async () => {
      for (const famille of ["Archivo Narrow", "Merriweather"]) {
        const d = document.createElement("span");
        d.textContent = "Évacuation des déchets verts";
        d.style.cssText = `position:fixed;left:-9999px;font-size:40px;font-family:"${famille}"`;
        document.body.appendChild(d);
      }
      await document.fonts.ready;
    });
    const [etroite, large] = await page.evaluate(() =>
      [...document.querySelectorAll("span")]
        .filter((s) => s.style.left === "-9999px")
        .map((s) => s.getBoundingClientRect().width)
    );
    // **Un zéro ne prouve rien** (`CLAUDE.md` §5) : une mesure impossible n'est
    // pas un succès. On refuse de conclure sur une boîte vide.
    assert.ok(etroite > 50 && large > 50, `mesure impossible : ${etroite} / ${large}`);
    assert.ok(
      large - etroite > 30,
      `Archivo Narrow (${Math.round(etroite)} px) et Merriweather (${Math.round(large)} px) ` +
        "font la même largeur : aucune des deux n'est chargée, l'écran montre la police de l'appareil"
    );
  });

  await cas("choisir une typographie la garde, sans rien changer au devis avant « Valider »", async () => {
    await page.click('[data-atlas="typo-merriweather"]');
    const lu = await attendreEnBase(() => regle("devis"), (v) => v?.typographie === "merriweather");
    assert.equal(lu?.typographie, "merriweather", "la typographie n'a pas été gardée");
    assert.equal((await allureEnBase())?.doc_typographie, null, "le devis a changé avant « Valider »");
  });

  await cas("un fond choisi se garde, et l'aperçu se repeint", async () => {
    // **`fill`, et pas `value = …` suivi d'un événement.** React suit la valeur
    // de ses champs contrôlés : posée à la main, elle ne déclenche pas son
    // `onChange`, et le contrôle rougirait sur un écran qui marche.
    await page.fill('[data-atlas="couleur-fond"]', "#1c2b1c");
    const lu = await attendreEnBase(() => regle("devis"), (v) => v?.fond === "#1c2b1c");
    assert.equal(lu?.fond, "#1c2b1c", "le fond n'a pas été gardé");

    // Et l'aperçu doit MONTRER ce fond : un aperçu resté crème pendant que le
    // devis part en vert, c'est le mensonge d'écran que ce lot combat.
    const fond = await page.locator('[data-atlas="allure-feuille"]').evaluate(
      (n) => getComputedStyle(n).backgroundColor
    );
    assert.equal(fond, "rgb(28, 43, 28)", `l'aperçu est resté ${fond}`);
  });

  await cas("SUR UN FOND SOMBRE, L'APERÇU ÉCLAIRCIT SON ENCRE", async () => {
    // Sa capture du 22 août — *« le mode nuit est illisible »* — était le même
    // défaut ailleurs. Une encre qui ne suit pas le fond ne se voit qu'à
    // l'impression, chez le client.
    const [fond, encre] = await page.locator('[data-atlas="allure-feuille"]').evaluate((n) => {
      const s = getComputedStyle(n);
      return [s.backgroundColor, s.color];
    });
    const clarte = (c: string) => {
      const [r, v, b] = c.match(/\d+/g)!.map(Number);
      return 0.299 * r + 0.587 * v + 0.114 * b;
    };
    assert.ok(
      clarte(encre) - clarte(fond) > 90,
      `encre ${encre} sur fond ${fond} : le devis serait illisible`
    );
  });

  await cas("L'APERÇU RESTE À L'ÉCRAN QUAND ON DESCEND CHOISIR UNE POLICE", async () => {
    // **Sa plainte du 24 août 2026 :** *« lorsque je modifie mon devis, je suis
    // obligé de descendre pour voir les modifications ».* Trois rangements lui
    // ont été dessinés (planche 96) ; il a répondu **« la B »** — l'aperçu
    // collé en tête du bloc.
    //
    // **Ce cas mesure le GESTE, pas la feuille de style.** Vérifier
    // `position: sticky` prouverait qu'une propriété est écrite, pas qu'elle
    // agit : un parent en `overflow: hidden` la neutralise sans rien changer au
    // CSS. On descend donc jusqu'à la dernière police, et l'on regarde où est
    // la feuille — comme lui.
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForSelector('[data-atlas="typo-merriweather"]', { timeout: 30_000 });

    // **La dernière carte, quelle qu'elle soit** : Merriweather l'était parmi
    // six ; parmi dix-huit (16 décembre 2026), elle est au milieu, et le cas
    // ne descendait plus jusqu'en bas.
    const derniere = page.locator('[data-atlas^="typo-"]').last();
    await derniere.scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);

    const vu = await page.evaluate(() => {
      const f = document.querySelector('[data-atlas="allure-feuille"]');
      if (!f) return null;
      const r = f.getBoundingClientRect();
      return { haut: r.top, bas: r.bottom, hauteur: r.height, ecran: window.innerHeight };
    });
    assert.ok(vu, "L'aperçu n'existe plus sur l'écran des documents.");
    assert.ok(
      vu!.hauteur > 0,
      "L'aperçu mesure zéro pixel : rien n'est mesurable ici, et un vert ne prouverait rien."
    );
    // **Visible pour de bon** : au moins la moitié de la feuille dans l'écran.
    // Un liseré de deux pixels n'est pas un aperçu.
    const dedans = Math.max(0, Math.min(vu!.bas, vu!.ecran) - Math.max(vu!.haut, 0));
    assert.ok(
      dedans >= vu!.hauteur / 2,
      `Descendu jusqu'à la dernière police, il ne reste que ${Math.round(dedans)} px d'aperçu ` +
        `sur ${Math.round(vu!.hauteur)} : c'est l'écran d'avant sa proposition B, celui dont il ` +
        `disait « je suis obligé de descendre pour voir les modifications ».`
    );

    // **Et il SUIT le choix**, sans qu'on remonte. Une feuille collée qui ne se
    // repeindrait pas serait pire que l'écran d'avant : il la croirait à jour.
    //
    // **On touche une police QUI N'EST PAS DÉJÀ CHOISIE**, et c'est ce cas-ci
    // qui l'a appris : un cas plus haut dans cette suite avait posé Playfair,
    // si bien qu'on comparait la même famille avant et après — le contrôle
    // accusait un écran juste. Il lit donc l'état, puis vise ailleurs.
    const avant = await page.locator('[data-atlas="allure-feuille"]').evaluate(
      (n) => getComputedStyle(n).fontFamily
    );
    const cible = /merriweather/i.test(avant) ? "typo-inter" : "typo-merriweather";
    const autre = page.locator(`[data-atlas="${cible}"]`);
    await autre.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await autre.click();
    await page.waitForTimeout(900);
    const apres = await page.locator('[data-atlas="allure-feuille"]').evaluate(
      (n) => getComputedStyle(n).fontFamily
    );
    assert.notEqual(
      apres,
      avant,
      `Toucher « ${cible} » n'a pas repeint l'aperçu resté en haut (lu « ${apres} » avant comme après).`
    );

    // **On repose ce qu'on a trouvé.** Le cas suivant vérifie que le choix
    // survit au rechargement, et il attend Playfair : laisser Inter derrière
    // soi le ferait rougir sur du code juste. Un cas qui réécrit le décor de
    // ses voisins déplace le défaut au lieu de l'attraper.
    if (cible !== "typo-merriweather") {
      const merriweather = page.locator('[data-atlas="typo-merriweather"]');
      await merriweather.scrollIntoViewIfNeeded();
      await merriweather.click();
      await page.waitForTimeout(900);
    }
  });

  await cas("le choix survit au rechargement — il n'est pas seulement à l'écran", async () => {
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForSelector('[data-atlas="typo-merriweather"]', { timeout: 30_000 });
    const choisie = await page.getAttribute('[data-atlas="typo-merriweather"]', "aria-pressed");
    assert.equal(choisie, "true", "la typographie choisie n'est plus cochée après rechargement");
    // **Le code « #1C2B1C » écrit à côté du nuancier est parti le 26 octobre
    // 2026** (sa planche des Réglages soignés) : il ne disait rien. Ce que ce
    // cas défend n'a pas changé, la couleur relue de la base est celle du
    // nuancier ; on la lit donc dans le nuancier lui-même (`CLAUDE.md` §5 bis).
    const valeur = await page.inputValue('[data-atlas="couleur-fond"]');
    assert.equal(valeur.toLowerCase(), "#1c2b1c", `le nuancier porte ${valeur}`);
  });

  await cas("« Valider le devis » met le réglage sur le devis, et la barre s'en va", async () => {
    await valider(page, "Valider le devis");
    const lu = await allureEnBase();
    assert.equal(lu?.doc_typographie, "merriweather");
    assert.equal(lu?.doc_fond, "#1c2b1c");
    assert.equal(await regle("devis"), null, "un brouillon est resté après « Valider »");
  });

  // ── LA MÊME CHOSE POUR LA FACTURE, sa demande du 22 décembre 2026 ─────────
  // *« ce que je veux pour le devis, je veux la même chose pour la facture. Et
  // après, on peut également le régler pour la facture. Et ensuite, on valide
  // les deux »*. Ses gestes, dans l'ordre où il les dit.
  const fondDeLaFeuille = () => page.locator('[data-atlas="allure-feuille"]').evaluate((n) => getComputedStyle(n).backgroundColor);

  await cas("le devis validé seul n'a pas changé la facture : son onglet montre la sienne", async () => {
    await page.click('[data-atlas="allure-document-facture"]');
    assert.equal(await page.getAttribute('[data-atlas="allure-document-facture"]', "aria-pressed"), "true");
    await page.locator('[data-atlas="allure-feuille"]', { hasText: "FACTURE" }).waitFor({ timeout: 10_000 });
    assert.notEqual(await fondDeLaFeuille(), "rgb(28, 43, 28)", "la facture a pris le fond du devis sans qu'il le demande");
  });

  await cas("« La même chose pour la facture » : elle reprend le devis, et l'écran la montre", async () => {
    await page.click('[data-atlas="allure-document-devis"]');
    await page.locator('[data-atlas="allure-meme-chose"]').click();
    await page.locator('[data-atlas="allure-pareils"]').waitFor({ timeout: 20_000 });
    assert.equal(await page.getAttribute('[data-atlas="allure-document-facture"]', "aria-pressed"), "true", "la facture ne se montre pas");
    assert.equal(await fondDeLaFeuille(), "rgb(28, 43, 28)");
    assert.equal((await regle("facture"))?.fond, "#1c2b1c");
    mkdirSync(CAPTURES, { recursive: true });
    await page.screenshot({ path: `${CAPTURES}/allure-meme-chose.png` });
  });

  await cas("réglée à part, la facture ne touche pas au devis ; l'adresse retient son onglet", async () => {
    await page.fill('[data-atlas="couleur-accent"]', "#6e2433");
    await attendreEnBase(() => regle("facture"), (v) => v?.accent === "#6e2433");
    assert.equal(await regle("devis"), null, "régler la facture a touché au devis");
    await page.reload({ waitUntil: "networkidle" });
    assert.equal(await page.getAttribute('[data-atlas="allure-document-facture"]', "aria-pressed"), "true", "relu, l'écran a perdu la facture");
    assert.equal(await page.inputValue('[data-atlas="couleur-accent"]'), "#6e2433");
  });

  await cas("« Placer sur la page » ouvre la facture, et la flèche ramène à la facture", async () => {
    await page.click('[data-atlas="logo-placer"]');
    await page.waitForURL(`${BASE}/reglages/documents/allure/placer?document=facture`, { timeout: 30_000 });
    await page.locator('[data-atlas="placer-page"][aria-label="La première page de votre facture"]').waitFor({ timeout: 30_000 });
    await page.click('[aria-label="Retour"]');
    await page.waitForURL(`${BASE}/reglages/documents/allure?document=facture`, { timeout: 30_000 });
    await page.locator('[data-atlas="allure-document-facture"][aria-pressed="true"]').waitFor({ timeout: 30_000 });
  });

  await cas("les deux réglés : « Valider les deux »", async () => {
    await page.click('[data-atlas="allure-document-devis"]');
    await page.fill('[data-atlas="couleur-accent"]', "#1f3a5f");
    await attendreEnBase(() => regle("devis"), (v) => v?.accent === "#1f3a5f");
    await valider(page, "Valider les deux");
    assert.equal((await allureEnBase())?.doc_accent, "#1f3a5f");
    const facture = await allureReglee(pool, "facture", "valide");
    assert.equal(facture?.accent, "#6e2433", "la facture validée ne porte pas son accent à elle");
    assert.equal(facture?.fond, "#1c2b1c");
  });

  await cas("« revenir aux réglages d'aujourd'hui », puis « Valider », vide les colonnes", async () => {
    // **Vide, et pas la couleur du jour écrite en clair** : c'est ce qui permet
    // à ses documents de suivre la charte si elle bouge.
    await page.click('[data-atlas="allure-defaut"]');
    await valider(page, "Valider le devis");
    const lu = await allureEnBase();
    assert.equal(lu?.doc_fond, null, "le fond n'a pas été remis à vide");
    assert.equal(lu?.doc_typographie, null, "la typographie n'a pas été remise à vide");
    assert.equal(lu?.doc_accent, null);
  });

  await cas("le bouton « revenir » disparaît quand il n'y a plus rien à défaire", async () => {
    // Un bouton qui reste allumé sur un réglage déjà par défaut fait douter :
    // on appuie, rien ne bouge, et l'on ne sait plus si l'écran répond.
    await page.waitForTimeout(400);
    assert.equal(await page.locator('[data-atlas="allure-defaut"]').count(), 0);
  });

  // ── SON LOGO, sur l'écran où il rédige (25 août 2026) ─────────────────────
  //
  // *« Je viens de modifier l'apparence de mon devis, j'ai rajouté un logo en
  // haut à gauche mais il n'est pas visible. »* Le logo partait bien sur le PDF
  // et s'affichait dans l'aperçu de ce réglage — mais l'écran où il RÉDIGE son
  // devis, celui qu'il regarde le plus, ne le montrait nulle part.
  //
  // Le contrôle va d'un bout à l'autre : on POSE le logo comme lui le pose,
  // puis on ouvre un devis et on regarde. Vérifier la seule présence de la
  // balise ne suffirait pas — une image cassée est aussi une balise.
  await cas("le logo posé dans les réglages apparaît sur le devis", async () => {
    await page.goto(`${BASE}/reglages/documents/allure`, { waitUntil: "networkidle" });
    // Le champ de fichier est CACHÉ derrière son bouton (c'est la forme de
    // l'écran) : on attend le bouton, et l'on pose le fichier dans le champ.
    // Sans geste qui le vise, le champ AJOUTE un logo : sans logo encore,
    // c'est le sien (plusieurs logos, 9 décembre 2026).
    await page.waitForSelector('[data-atlas="logo-ajouter"], [data-atlas="logo-assez"]', { timeout: 30_000 });

    // Un vrai PNG, minuscule mais valide — un pixel.
    const pixel = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      "base64"
    );
    await page.setInputFiles('[data-atlas="logo-fichier"]', {
      name: "logo.png",
      mimeType: "image/png",
      buffer: pixel,
    });
    await page.waitForSelector('[data-atlas="logo-case"] img', { timeout: 30_000 });

    await valider(page, "Valider le devis");

    // Un chantier avec son devis, comme il y arrive.
    await page.goto(`${BASE}/chantiers/nouveau`, { waitUntil: "networkidle" });
    await page.fill('input[placeholder="Bernard"]', `M. Logo ${Date.now()}`);
    // Le chemin partagé, plutôt qu'un bouton nommé à la main : « Créer le
    // chantier » a disparu de l'écran le 22 août, et deux copies de la même
    // manœuvre divergent toujours.
    const idChantier = await creerPuisFiche(page, BASE);
    await page.goto(`${BASE}/chantiers/${idChantier}/devis-complet`, { waitUntil: "networkidle" });

    const logo = page.locator('[data-atlas="logo-devis"]');
    await logo.waitFor({ timeout: 30_000 });

    // **Chargée pour de bon, et pas seulement présente.** `naturalWidth` vaut
    // zéro sur une image cassée : sans cette mesure, une adresse fausse
    // passerait au vert et c'est lui qui verrait le carré vide.
    const chargee = await logo.evaluate((el) => (el as HTMLImageElement).naturalWidth > 0);
    assert.ok(chargee, "le logo est dans la page mais ne se charge pas : l'adresse ne sert rien");

    // Et il est AU-DESSUS du nom de l'entreprise, comme sur le document.
    const boiteLogo = await logo.boundingBox();
    const boiteNom = await page.locator('[aria-label="Nom de l\'entreprise"]').first().boundingBox();
    assert.ok(boiteLogo && boiteNom, "impossible de mesurer le logo ou le nom");
    assert.ok(
      boiteLogo.y + boiteLogo.height <= boiteNom.y + 4,
      `le logo doit être au-dessus du nom (logo à ${Math.round(boiteLogo.y)}, nom à ${Math.round(boiteNom.y)})`
    );
    assert.ok(boiteLogo.height > 10, `le logo est écrasé : ${Math.round(boiteLogo.height)} px de haut`);

    // **Une capture, pour être REGARDÉE** : quatre défauts de ce dépôt sont
    // sortis d'une image et d'aucun test (`CLAUDE.md` §5).
    mkdirSync(CAPTURES, { recursive: true });
    await page.screenshot({ path: `${CAPTURES}/devis-avec-logo.png` });
  });

  await contexte.close();
  await navigateur.close();
  await pool.end();

  console.log(
    echecs === 0
      ? "\n✅ L'allure va de l'écran des réglages jusqu'au document du client."
      : `\n❌ L'allure de ses devis — ${echecs} échec(s).`
  );
  if (echecs > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
