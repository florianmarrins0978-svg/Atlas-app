import assert from "node:assert";
import { mkdirSync } from "node:fs";
import path from "node:path";
import type { Page, BrowserContext } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { pool } from "../src/server/db/client";
import { ADRESSE } from "./_adresse";

/**
 * La fiche de chantier, du premier geste au rapport reçu par le client.
 *
 * *Sa demande du 16 août 2026 : « une fiche où ils cochent ce qu'ils ont fait
 * ou non sur le chantier et ensuite qu'ils peuvent enregistrer et envoyer
 * directement au client ».* Puis, le 17 : **« Fait la C »** — le client est
 * nommable à tout moment. Depuis le 22 septembre 2026, le nommer recoche son
 * dernier passage, et toutes les lignes de la fiche restent.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * **CE QUE CETTE SUITE TIENT, ET QU'AUCUNE AUTRE NE PEUT VOIR.**
 *
 * `test-passage-entretien.ts` éprouve les règles et le dépôt : les coches du
 * dernier passage,
 * l'invariant du rapport figé, l'isolation, la lecture par jeton. Toutes
 * resteraient vertes si l'ÉCRAN n'appelait jamais ces fonctions — c'est le
 * piège 13 du dépôt, « une règle juste que l'écran n'applique pas ne protège
 * personne ».
 *
 * On traverse donc le parcours entier, au doigt : ouvrir, cocher, nommer le
 * client, poser le temps à la molette, envoyer — puis **ouvrir la page du
 * client dans un contexte SANS session**, ce qu'aucune suite base ne peut
 * faire. C'est là qu'on vérifie que ce qui n'a pas été fait n'y figure pas.
 *
 * **Et les captures sont prises en passant** (`ATLAS_CAPTURES`) : quatre
 * défauts réels de ce dépôt sont sortis d'une image et d'aucun test vert
 * (`CLAUDE.md` §5).
 */

const BASE = ADRESSE;
/** Reconnaissable, et retiré à la fin : aucune autre suite ne doit le lire. */
const CLIENT = "Chantier E2E Fiche";
const DOSSIER_CAPTURES = process.env.ATLAS_CAPTURES ?? null;

let passed = 0;
let failed = 0;
async function test(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`✅ ${nom}`);
    passed++;
  } catch (err) {
    console.error(`❌ ${nom}`);
    console.error(`   ${err instanceof Error ? err.message : err}`);
    failed++;
  }
}

async function capturer(page: Page, nom: string) {
  if (!DOSSIER_CAPTURES) return;
  mkdirSync(DOSSIER_CAPTURES, { recursive: true });
  // `networkidle` et non `domcontentloaded` : la feuille de style n'est pas
  // appliquée au second, et une capture prise là ne montre pas l'écran servi
  // (leçon du 15 août 2026, `CLAUDE.md` §5).
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: path.join(DOSSIER_CAPTURES, `${nom}.png`), fullPage: true });
}

async function seConnecter(context: BrowserContext): Promise<Page> {
  const page = await context.newPage();
  await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 30_000 });
  return page;
}

/**
 * Efface ce que cette suite a écrit — elle tourne sur la base de démonstration.
 *
 * **Appelée au DÉBUT, jamais à la fin, et c'est délibéré.** Le rapport envoyé
 * qu'elle laisse derrière elle est ce dont
 * `test-pages-publiques-sans-navigation-e2e` a besoin pour éprouver que
 * `/entretien` ne montre pas la barre du patron : sans lui, cette garde-là
 * passerait au vert sans avoir ouvert la page. C'est le même arrangement que le
 * devis et la facture, dont les suites fabriquent leurs liens pour les
 * suivantes. Le nettoyage d'ouverture suffit à ne rien accumuler.
 */
async function nettoyer() {
  await pool.query(
    `DELETE FROM passages_entretien
      WHERE client_id IN (SELECT id FROM clients WHERE nom = $1)`,
    [CLIENT]
  );
  await pool.query(`DELETE FROM clients WHERE nom = $1`, [CLIENT]);
}

async function main() {
  await nettoyer();

  // Un client à nous, pour ne dépendre d'aucun autre jeu de données — et avec
  // un téléphone, sans quoi l'écran n'offrirait pas le SMS tout prêt.
  //
  // **L'entreprise se déduit du COMPTE de démonstration, jamais d'un
  // `LIMIT 1`.** La base en porte plusieurs — les suites précédentes en
  // laissent —, et une entreprise prise au hasard fabrique un client que
  // l'écran ne montrera jamais : le contrôle rougirait alors en accusant le
  // choix du client, qui n'y serait pour rien. Payé une fois, le 18 août 2026.
  const { rows: entreprises } = await pool.query(
    `SELECT m.entreprise_id AS id FROM membres_entreprise m
       JOIN users u ON u.id = m.utilisateur_id
      WHERE u.email = 'demo@atlas.local' LIMIT 1`
  );
  assert.ok(entreprises[0]?.id, "le compte de démonstration n'appartient à aucune entreprise");
  const entrepriseId = entreprises[0].id as string;
  await pool.query(
    `INSERT INTO clients (entreprise_id, nom, telephone, civilite) VALUES ($1, $2, '0612345678', 'mme')`,
    [entrepriseId, CLIENT]
  );

  const browser = await lancerNavigateur();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await seConnecter(context);

  await test("Le modèle est là, depuis Paysage", async () => {
    // `networkidle` : le bouton est un composant client, et un appui posé avant
    // l'hydratation ne déclenche rien. Sous la charge d'une batterie complète,
    // l'écart se compte en secondes — la suite passait seule et rougissait dans
    // la batterie, ce qui est le pire des deux états.
    await page.goto(`${BASE}/paysage/fiche/composer`, { waitUntil: "networkidle" });
    // Le compte de démonstration le porte d'office depuis le 29 septembre 2026 ;
    // une suite voisine a pu le vider, et c'est alors son bouton qui le remet.
    const remettre = page.getByRole("button", { name: "Remettre le modèle Cause" });
    if ((await page.locator("[data-prestation]").count()) === 0 && (await remettre.isVisible().catch(() => false))) {
      await remettre.click();
    }
    // Attente qui monte, plutôt qu'un délai fixe choisi au doigt mouillé.
    for (const essai of [1, 2, 3, 4, 5]) {
      const { rows } = await pool.query(
        `SELECT count(*)::int AS n FROM prestations_entretien WHERE entreprise_id = $1`,
        [entrepriseId]
      );
      if (rows[0].n > 0) return;
      await page.waitForTimeout(essai * 600);
    }
    assert.fail("le modèle est resté vide après le geste des réglages");
  });

  await test("L'onglet Paysage mène à la fiche, et elle s'ouvre", async () => {
    await page.goto(`${BASE}/paysage`, { waitUntil: "domcontentloaded" });
    await capturer(page, "01-onglet-paysage");
    await page.getByText("Fiche de chantier").first().click();
    await page.waitForURL(`${BASE}/paysage/fiche`, { timeout: 30_000 });
    await capturer(page, "02-liste-des-fiches");

    await page.waitForLoadState("networkidle");
    await page.locator('[data-atlas="ouvrir-fiche-chantier"]').click();
    await page.waitForURL(/\/paysage\/fiche\/[0-9a-f-]{36}/, { timeout: 30_000 });
    await capturer(page, "03-fiche-nue");

    const cases = page.locator('[data-atlas="fiche-chantier"] button[data-atlas="prestation"]');
    assert.ok(
      (await cases.count()) > 0,
      "la fiche s'est ouverte sans une seule prestation à cocher"
    );
  });

  await test("Cocher tient : l'écran ET la base", async () => {
    const cases = page.locator('[data-atlas="fiche-chantier"] button[data-atlas="prestation"]');
    for (const i of [0, 1, 5]) await cases.nth(i).click();
    await page.waitForTimeout(900);
    await capturer(page, "04-fiche-cochee");

    // **Le contrôle regarde la BASE, pas seulement la coche à l'écran.** Un
    // écran qui bouge sans que rien ne s'écrive est exactement le défaut que
    // l'optimisme d'affichage peut fabriquer.
    const { rows } = await pool.query(
      `SELECT count(*)::int AS n FROM lignes_passage l
         JOIN passages_entretien p ON p.id = l.passage_id
        WHERE p.entreprise_id = $1 AND p.envoye_le IS NULL AND l.faite`,
      [entrepriseId]
    );
    assert.equal(rows[0].n, 3, "les coches ne sont pas arrivées en base");
  });

  await test("Nommer le client ne retire aucune ligne, et ne perd aucune coche", async () => {
    // Sa règle du 22 septembre 2026 : « les 20 points qui composent ma fiche
    // doivent être présents ! ». L'ancien repli retirait les lignes que ce
    // client ne prenait pas d'habitude, et il ne pouvait plus cocher un travail
    // en plus.
    const lignesAvant = await page.locator('[data-atlas="fiche-chantier"] button[data-atlas="prestation"]').count();
    const avant = await page
      .locator('[data-atlas="fiche-chantier"] button[data-atlas="prestation"][aria-pressed="true"]')
      .count();

    await page.locator('[data-atlas="pont-client"]').click();
    await capturer(page, "05-choix-du-client");
    await page.locator('[data-atlas="choix-du-client"]').getByText(CLIENT).click();
    await page.waitForTimeout(1200);
    await capturer(page, "06-client-nomme");

    const apres = await page
      .locator('[data-atlas="fiche-chantier"] button[data-atlas="prestation"][aria-pressed="true"]')
      .count();
    assert.equal(apres, avant, "nommer le client a effacé une coche déjà posée");
    assert.ok(lignesAvant > 0, "aucune ligne à l'écran : rien n'est prouvé");
    assert.equal(
      await page.locator('[data-atlas="fiche-chantier"] button[data-atlas="prestation"]').count(),
      lignesAvant,
      "nommer le client a retiré des lignes de la fiche"
    );

    const { rows } = await pool.query(
      `SELECT p.id FROM passages_entretien p
         JOIN clients c ON c.id = p.client_id
        WHERE c.nom = $1`,
      [CLIENT]
    );
    assert.equal(rows.length, 1, "le client n'a pas été attaché au passage");
  });

  await test("Le temps se pose à la molette, et se relit tel quel", async () => {
    await page.selectOption('select[aria-label="Heures"]', "1");
    await page.selectOption('select[aria-label="Minutes"]', "45");
    await page.fill("textarea", "La haie du fond est à reprendre en octobre.");
    await page.locator("textarea").blur();

    /**
     * **On attend que l'enregistrement soit ARRIVÉ, pas qu'une seconde passe.**
     *
     * Ce contrôle tenait sur un `waitForTimeout(900)` : sous la batterie
     * complète, la sauvegarde dépasse ce délai et l'assertion accusait alors le
     * produit de perdre le temps saisi. Rouge le 25 août 2026, vert dans la
     * foulée jouée seule — un contrôle qui mesure la vitesse de la machine
     * plutôt que la règle s'apprend à être ignoré (`AGENTS.md`).
     *
     * **Il sait toujours échouer** : si la valeur n'arrive jamais, la boucle
     * s'épuise et l'assertion qui suit rougit exactement comme avant.
     */
    let enregistre: { minutes: number | null; observations: string | null } | undefined;
    for (let essai = 0; essai < 40; essai++) {
      const { rows } = await pool.query(
        `SELECT p.minutes, p.observations FROM passages_entretien p
           JOIN clients c ON c.id = p.client_id WHERE c.nom = $1`,
        [CLIENT]
      );
      enregistre = rows[0];
      // **LES DEUX, et non le premier arrivé.** Le temps et les observations
      // partent par DEUX écritures distinctes : n'attendre que le temps laissait
      // lire des observations encore vides. Constaté le 25 août 2026, après un
      // premier correctif qui ne guettait que `minutes`.
      if (enregistre?.minutes === 105 && /haie du fond/.test(enregistre?.observations ?? "")) break;
      await page.waitForTimeout(250);
    }
    await capturer(page, "07-temps-et-observations");

    assert.equal(enregistre?.minutes, 105, "le temps n'est pas arrivé en base");
    assert.match(enregistre?.observations ?? "", /haie du fond/);
  });

  await test("Le temps se masque au client, et la durée reste au patron", async () => {
    // Sa demande du 22 août 2026, dessinée en planche 92 puis codée le 23 :
    // *« un petit bouton on/off pour si l'utilisateur ne veut pas que le temps
    // apparaisse sur la fiche — on, il apparaîtrait ; off, il n'apparaîtrait
    // pas ».*
    //
    // **Le total gris à droite des listes est parti**, à sa demande du 23 août.
    // Le contrôle le refuse : sans lui, il reviendrait au premier remaniement.
    const molette = page.locator('select[aria-label="Heures"]').locator("..");
    const litMolette = (await molette.innerText()).trim();
    assert.doesNotMatch(
      litMolette,
      /1\s*h\s*45/,
      `le total gris est revenu à côté de la molette — lu : « ${litMolette} »`
    );

    const bascule = page.locator('[data-atlas="temps-visible"]');
    await bascule.waitFor({ state: "visible", timeout: 15_000 });
    assert.equal(
      await bascule.getAttribute("aria-pressed"),
      "true",
      "une fiche neuve ne part pas sur « Visible » : ce n'est plus ce que l'application faisait"
    );

    await bascule.click();
    await page.waitForTimeout(900);
    await capturer(page, "07b-temps-masque");
    assert.equal(await bascule.getAttribute("aria-pressed"), "false", "l'interrupteur ne s'éteint pas");
    // **L'état se lit en toutes lettres** : un curseur nu se décode, et cet
    // écran se regarde avec un gant, entre deux chantiers.
    assert.match((await bascule.innerText()).trim(), /masqué/i, "l'état éteint ne s'écrit pas");
    const fiche = await page.locator('[data-atlas="fiche-chantier"]').innerText();
    assert.match(
      fiche,
      /Votre client ne le verra pas sur son retour d'intervention\./,
      "la phrase qu'il a dictée le 23 août ne paraît pas sous la molette"
    );

    // **Masquer n'efface pas.** La durée est toujours en base — c'est ce qui
    // lui dit ce qu'a coûté un chantier, et la perdre l'obligerait à la
    // ressaisir au passage suivant.
    const masque = await pool.query(
      `SELECT p.minutes, p.temps_visible FROM passages_entretien p
         JOIN clients c ON c.id = p.client_id WHERE c.nom = $1`,
      [CLIENT]
    );
    assert.equal(masque.rows[0].temps_visible, false, "le masquage n'est pas arrivé en base");
    assert.equal(masque.rows[0].minutes, 105, "masquer a effacé la durée du patron");

    // On rallume : la suite de ce parcours lit « 1 h 45 » sur la page du client.
    await bascule.click();
    await page.waitForTimeout(900);
    assert.equal(await bascule.getAttribute("aria-pressed"), "true", "l'interrupteur ne se rallume pas");
    const rallume = await pool.query(
      `SELECT p.temps_visible FROM passages_entretien p
         JOIN clients c ON c.id = p.client_id WHERE c.nom = $1`,
      [CLIENT]
    );
    assert.equal(rallume.rows[0].temps_visible, true, "rallumer n'est pas arrivé en base");
  });

  await test("« Envoyé par » se choisit sous le nom du client", async () => {
    // Sa demande du 20 août 2026 : *« sous le nom du client, il doit y avoir la
    // mention envoyé par avec le choix soit SMS, soit par email »*.
    const choix = page.locator('[data-atlas="choix-du-canal"]');
    await choix.waitFor({ state: "visible", timeout: 15_000 });
    assert.match(await choix.innerText(), /envoyé par/i);

    // Le défaut vient de la fiche du client — ici un téléphone, pas d'e-mail.
    assert.equal(
      await choix.locator('[data-canal="sms"]').getAttribute("aria-pressed"),
      "true",
      "le canal proposé n'est pas celui de la fiche du client"
    );
    // Et le canal sans coordonnée le DIT, au lieu d'être caché.
    assert.match(await choix.locator('[data-canal="email"]').innerText(), /absent/i);

    // Le choisir éteint le bouton d'envoi, avec sa raison.
    await choix.locator('[data-canal="email"]').click();
    await page.waitForTimeout(400);
    const texte = await page.locator('[data-atlas="fiche-chantier"]').innerText();
    assert.match(texte, /pas d'e-mail dans sa fiche/i, "le refus ne nomme pas ce qui manque");

    // On revient au SMS pour la suite.
    await choix.locator('[data-canal="sms"]').click();
    await page.waitForTimeout(400);
  });

  await test("Envoyer fige le rapport, et ouvre SA messagerie tout de suite", async () => {
    // **L'ouverture doit suivre l'appui, sans écran entre les deux** — sa
    // demande du 20 août : *« pas comme là où ça nous ouvre d'abord une autre
    // page avant de pouvoir envoyer »*.
    //
    // **Ce que ce contrôle ne prouve PAS, et il faut le dire :** qu'iOS honore
    // cette ouverture quand elle suit une réponse du serveur plutôt que le
    // doigt. Aucun navigateur d'ici ne répond pour Safari — d'où l'écran figé
    // qui reste derrière, avec son bouton.
    await page.locator('[data-atlas="envoyer-fiche"]').click();
    await page.waitForTimeout(1500);
    await capturer(page, "08-rapport-fige");

    // L'écran touche pour lui un vrai lien, qu'il laisse dans le document :
    // c'est ce qui rend l'adresse lisible ici (`src/lib/ouvrir-messagerie.ts`),
    // et c'est le même mécanisme que l'envoi du devis — un seul comportement à
    // éprouver sur son téléphone, pas deux.
    const porte = page.locator("a[data-transmission-directe]");
    assert.equal(
      await porte.count(),
      1,
      "« Enregistrer et envoyer » n'a ouvert aucune messagerie"
    );
    const adresse = (await porte.getAttribute("href")) ?? "";
    // Le numéro sans ses espaces, sinon l'application ouvre un message SANS
    // destinataire et il ne le découvre que dans Messages.
    assert.match(adresse, /^sms:\d+\?/, `destinataire mal formé : ${adresse.slice(0, 60)}`);
    assert.ok(
      decodeURIComponent(adresse).includes("/entretien/"),
      "le message ouvert ne porte pas le lien du rapport"
    );
    // **Sa civilité arrive avec lui, comme son téléphone** (16 décembre 2026).
    // La fiche s'ouvre sans client ; nommée ensuite, elle gardait la civilité
    // vide du passage, et le message disait « Mr. » à une cliente, par la
    // civilité par défaut.
    assert.ok(
      decodeURIComponent(adresse).includes(`Mme ${CLIENT}`),
      `le message ne nomme pas la cliente par sa civilité : ${decodeURIComponent(adresse).slice(0, 160)}`
    );

    const { rows } = await pool.query(
      `SELECT p.envoye_le, p.empreinte, p.jeton, p.client_nom
         FROM passages_entretien p JOIN clients c ON c.id = p.client_id
        WHERE c.nom = $1`,
      [CLIENT]
    );
    assert.ok(rows[0].envoye_le, "le rapport n'a pas été figé");
    assert.equal((rows[0].empreinte ?? "").length, 64, "l'empreinte manque");
    assert.ok(rows[0].jeton, "le lien du client n'a pas été créé");
    assert.equal(rows[0].client_nom, CLIENT, "le nom du client n'est pas parti avec le rapport");

    // **Aucun fournisseur d'envoi, et c'est un choix** (`docs/A-FAIRE.md` §5) :
    // le message part de SA messagerie. Le bouton doit donc être un lien `sms:`.
    const lien = page.locator('[data-atlas="ouvrir-sms-fiche"]');
    await lien.waitFor({ state: "visible", timeout: 15_000 });
    const href = await lien.getAttribute("href");
    assert.ok(href?.startsWith("sms:"), `le bouton d'envoi n'ouvre pas un SMS — lu : ${href}`);
    assert.ok(href?.includes("%2Fentretien%2F"), "le SMS ne porte pas le lien du rapport");
    // **Le lien doit être ABSOLU dans le message.** Un chemin seul ne s'ouvre
    // nulle part depuis Messages, et le client n'aurait aucun moyen de le dire.
    assert.ok(
      href?.includes("http%3A%2F%2F") || href?.includes("https%3A%2F%2F"),
      "le lien du SMS n'est pas une adresse complète"
    );
    // Et le numéro part sans ses espaces : espacé, l'application de messagerie
    // n'y reconnaît plus un destinataire et ouvre un message vide.
    assert.ok(href?.startsWith("sms:0612345678"), `destinataire mal formé : ${href}`);
  });

  await test("Le CLIENT reçoit ce qui a été fait — et rien d'autre", async () => {
    const { rows } = await pool.query(
      `SELECT p.jeton FROM passages_entretien p JOIN clients c ON c.id = p.client_id
        WHERE c.nom = $1`,
      [CLIENT]
    );
    // **Un contexte neuf, SANS session** : c'est le seul moyen de prouver que
    // la page tient debout pour quelqu'un qui n'a pas de compte — et qu'elle ne
    // lui montre pas les écrans du patron.
    const anonyme = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const pageClient = await anonyme.newPage();
    await pageClient.goto(`${BASE}/entretien/${rows[0].jeton}`, { waitUntil: "domcontentloaded" });
    await pageClient.locator('[data-atlas="rapport-entretien"]').waitFor({ timeout: 30_000 });
    await capturer(pageClient, "09-ce-que-le-client-recoit");

    const texte = await pageClient.locator("body").innerText();
    // Insensible à la casse : le surtitre est mis en capitales par la feuille
    // de style, et `innerText` rend ce qui est AFFICHÉ, pas la source.
    //
    // **Cette suite réclamait « compte rendu de passage » jusqu'au 9 septembre
    // 2026, et elle rougissait sur du code juste.** Le patron avait fait
    // renommer la page (commit `dc4449dc`) ; ce contrôle, lui, exigeait encore
    // l'ancien mot. C'est le §5 bis de `CLAUDE.md` : quand une suite rougit
    // après un retrait qu'il a demandé, **on adapte le contrôle, on ne remet
    // pas le libellé** — sinon son écran devient impossible à changer.
    assert.match(texte, /retour d'intervention/i);
    assert.match(texte, /1 h 45/, "le temps passé n'apparaît pas");
    assert.match(texte, /haie du fond/, "les observations n'apparaissent pas");
    // **L'année s'écrit toujours** (25 septembre 2026) : le client relit ce
    // rapport l'année suivante, et « jeudi 17 septembre » n'y désigne plus rien.
    assert.match(
      texte,
      /(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche) (1er|\d{1,2}) [a-zéû]+ 20\d\d/i,
      "le jour du passage est écrit sans son année"
    );

    // Sa décision « B » du 16 août : le client lit ce qui a été FAIT chez lui.
    // Trois lignes cochées sur vingt : les dix-sept autres n'ont rien à y faire.
    // Les LIGNES, et non plus le caractère « ✓ » : la coche est un dessin
    // depuis la planche du 31 octobre 2026 (`RapportEntretien`).
    const coches = await pageClient.locator('[data-atlas="ligne-faite"]').count();
    assert.equal(coches, 3, `${coches} lignes affichées au client, au lieu des 3 cochées`);

    // Et la barre de navigation du patron n'a rien à faire au bas de la page
    // d'un client — c'est sa remarque du 12 août, tenue par `CHEMINS_DU_CLIENT`.
    assert.doesNotMatch(texte, /PLANNING/i, "le client voit les onglets de l'application");

    // Le HTML lui-même ne doit pas porter ce qui n'a pas été fait : une page
    // qui filtrerait à l'affichage laisserait le reste à portée d'un clic droit.
    const html = await pageClient.content();
    assert.doesNotMatch(html, /Scarification/, "une prestation non faite est dans le HTML du client");

    await anonyme.close();
  });

  await test("Sans le jeton exact, la page du client ne dit rien", async () => {
    const anonyme = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const pageClient = await anonyme.newPage();
    await pageClient.goto(`${BASE}/entretien/pas-un-vrai-jeton`, {
      waitUntil: "networkidle",
    });
    // **Attendre le verdict, pas l'écran d'attente.** Lu trop tôt, le contrôle
    // rendait « Chargement… » et accusait la page de ne pas refuser le jeton :
    // une erreur qui envoie chercher au mauvais endroit (`AGENTS.md`).
    await pageClient.getByText(/n'est plus valable/).waitFor({ timeout: 30_000 });
    const texte = await pageClient.locator("body").innerText();
    assert.match(texte, /n'est plus valable/, `lu à la place : « ${texte.slice(0, 120)} »`);
    await anonyme.close();
  });

  await test("Le passage SUIVANT chez lui garde toutes ses lignes, et recoche le dernier", async () => {
    // **Sa règle du 22 septembre 2026**, qui remplace le repli de l'arrangement
    // C : *« ce qui a déjà été coché par le passé se recoche automatiquement,
    // mais les 20 points qui composent ma fiche doivent être présents ! »*
    // (`ARCHITECTURE.md` §408). Elle ne se voit qu'au SECOND passage : au
    // premier, ce client n'a pas de rapport, et rien ne se coche.
    // `networkidle` : le bouton est un composant client, et un appui posé avant
    // l'hydratation ne déclenche rien — l'écran reste sur la liste sans un mot.
    await page.goto(`${BASE}/paysage/fiche`, { waitUntil: "networkidle" });
    await page.locator('[data-atlas="ouvrir-fiche-chantier"]').click();
    await page.waitForURL(/\/paysage\/fiche\/[0-9a-f-]{36}/, { timeout: 30_000 });

    // **Le jour se choisit DANS la fiche** (24 septembre 2026) : la roue y est,
    // posée sur le jour même.
    await page.locator('[data-atlas="fiche-chantier"] [data-atlas="jour-du-passage"]').waitFor({ timeout: 20_000 });

    const cases = page.locator('[data-atlas="fiche-chantier"] button[data-atlas="prestation"]');
    const cochees = page.locator('[data-atlas="fiche-chantier"] button[data-atlas="prestation"][aria-pressed="true"]');
    const entier = await cases.count();
    assert.ok(entier > 5, `la fiche ne s'ouvre pas sur le modèle entier (${entier} lignes)`);
    assert.equal(await cochees.count(), 0, "la fiche s'ouvre avec des coches avant que le client soit nommé");

    await page.locator('[data-atlas="pont-client"]').click();
    await page.locator('[data-atlas="choix-du-client"]').getByText(CLIENT).click();
    await page.waitForTimeout(1500);
    await capturer(page, "10-second-passage-recoche");

    assert.equal(await cases.count(), entier, "nommer le client a retiré des lignes de la fiche");
    // Les trois prestations du premier rapport, et elles seules, reviennent cochées.
    assert.equal(await cochees.count(), 3, "ce ne sont pas les coches du dernier rapport qui reviennent");
    const texte = await page.locator('[data-atlas="fiche-chantier"]').innerText();
    // **Le geste se DIT, en ses mots à lui.**
    assert.match(texte, /3 prestations cochées, celles du dernier chantier\./, "la phrase n'est pas la sienne");

    // **Sa capture du 24 septembre 2026** : il coche ensuite ce qu'il a fait en
    // plus, et la phrase restait sur le chiffre de la reprise. Elle suit.
    await page.locator('[data-atlas="fiche-chantier"] button[data-atlas="prestation"][aria-pressed="false"]').first().click();
    await page.waitForTimeout(800);
    assert.equal(await cochees.count(), 4, "la coche en plus n'a pas pris");
    const apres = await page.locator('[data-atlas="fiche-chantier"]').innerText();
    assert.match(apres, /4 prestations cochées\./, "la phrase ne suit pas la coche en plus");
    assert.doesNotMatch(apres, /celles du dernier chantier/, "la phrase attribue au dernier chantier une coche du jour");

    await page.goBack();
  });

  await test("Un rapport parti ne se modifie plus, et l'écran le dit", async () => {
    // On revient sur le rapport figé — le brouillon du cas précédent n'a rien
    // à voir ici, et le viser par erreur rendrait ce contrôle vert sur du vide.
    const { rows } = await pool.query(
      `SELECT p.id FROM passages_entretien p JOIN clients c ON c.id = p.client_id
        WHERE c.nom = $1 AND p.envoye_le IS NOT NULL`,
      [CLIENT]
    );
    await page.goto(`${BASE}/paysage/fiche/${rows[0].id}`, { waitUntil: "domcontentloaded" });
    const cases = page.locator('[data-atlas="fiche-chantier"] button[data-atlas="prestation"]');
    await assert.rejects(
      () => cases.first().click({ timeout: 3_000 }),
      "une case reste cliquable sur un rapport déjà parti"
    );

    // **Ce contrôle visait le mot « figé », et le patron l'a fait retirer le
    // 24 août 2026** — *« Ce rapport est figé en gris supprime »*. Réclamer un
    // libellé qu'il a fait enlever rendrait son écran impossible à changer
    // (`CLAUDE.md` §5 bis) : on vise donc plus profond que la phrase.
    //
    // Ce qui est vrai d'un rapport parti, et le restera quel que soit le mot :
    // il n'y a plus rien pour l'enregistrer, et il ne reste qu'à le transmettre.
    assert.equal(
      await page.locator('[data-atlas="envoyer-fiche"]').count(),
      0,
      "« Enregistrer et envoyer » est encore là sur un rapport déjà parti"
    );
    assert.equal(
      await page.locator('[data-atlas="ouvrir-sms-fiche"], [data-atlas="ouvrir-email-fiche"]').count(),
      1,
      "un rapport parti n'offre aucun moyen de le transmettre"
    );

    // **Et le canal est celui qu'il a CHOISI**, pas celui qu'on déduit de la
    // fiche du client — sa demande du 24 août. Ce client a un téléphone et pas
    // d'e-mail, et le SMS a été retenu plus haut dans le parcours.
    const bouton = page.locator('[data-atlas="ouvrir-sms-fiche"]');
    assert.equal(await bouton.count(), 1, "le canal choisi n'est pas celui du bouton");
    assert.match(
      (await bouton.innerText()).trim(),
      /envoyer par sms/i,
      "le bouton ne dit pas par quoi le rapport part"
    );
  });

  await test("Une fiche EN COURS se supprime depuis la liste — et le rapport parti, non", async () => {
    // **Sa demande du 24 août 2026** : *« Je ne peux pas supprimer les fiches en
    // cours. Il faut pouvoir les supprimer. »*
    //
    // **Ce que ce cas tient et que la suite base ne peut pas voir** :
    // `supprimerPassage` resterait vert si l'écran ne l'appelait jamais. On
    // supprime donc au doigt, depuis la liste, et l'on regarde la base.
    //
    // `networkidle` : la section est un composant client, et un « Retirer » touché
    // avant l'hydratation ne déclenche rien.
    await page.goto(`${BASE}/paysage/fiche`, { waitUntil: "networkidle" });

    const { rows: brouillons } = await pool.query(
      `SELECT p.id FROM passages_entretien p JOIN clients c ON c.id = p.client_id
        WHERE c.nom = $1 AND p.envoye_le IS NULL`,
      [CLIENT]
    );
    assert.equal(brouillons.length, 1, "ce cas n'a pas de brouillon à supprimer : il ne prouverait rien");
    const id = brouillons[0].id as string;

    // **Le rapport parti n'a PAS de « Retirer ».** Son lien vit chez le client : le
    // supprimer changerait son adresse en page morte. L'écran ne doit donc pas
    // même le proposer — et sans ce contrôle, le geste se poserait sur les deux
    // sections au premier remaniement.
    const { rows: envoyes } = await pool.query(
      `SELECT p.id FROM passages_entretien p JOIN clients c ON c.id = p.client_id
        WHERE c.nom = $1 AND p.envoye_le IS NOT NULL`,
      [CLIENT]
    );
    assert.ok(envoyes[0]?.id, "aucun rapport envoyé : la moitié de ce cas ne prouverait rien");
    assert.equal(
      await page.locator(`[data-supprimer-fiche="${envoyes[0].id}"]`).count(),
      0,
      "un rapport déjà parti chez le client porte un « Retirer »"
    );

    const retirer = page.locator(`[data-supprimer-fiche="${id}"]`);
    await retirer.waitFor({ state: "visible", timeout: 15_000 });
    await retirer.click();
    await capturer(page, "11-fiche-retiree-annulable");

    // **« Annuler » est là, et rien n'est encore écrit** — sa règle du 10 août.
    const tiroir = page.locator(".atlas-tiroir[data-ouvert='oui']");
    await tiroir.waitFor({ state: "visible", timeout: 5_000 });
    const { rows: pendant } = await pool.query(
      `SELECT count(*)::int AS n FROM passages_entretien WHERE id = $1`,
      [id]
    );
    assert.equal(pendant[0].n, 1, "la fiche a été effacée alors qu'« Annuler » était encore à l'écran");

    // Puis le tiroir se ferme, et le retrait devient définitif. L'attente monte
    // plutôt qu'un délai fixe : sous la charge d'une batterie, six secondes de
    // minuteur s'étirent.
    for (const essai of [1, 2, 3, 4, 5, 6]) {
      await page.waitForTimeout(essai * 1200);
      const { rows } = await pool.query(
        `SELECT count(*)::int AS n FROM passages_entretien WHERE id = $1`,
        [id]
      );
      if (rows[0].n === 0) {
        // Ses lignes sont parties avec elle : une fiche effacée qui laisse
        // vingt lignes derrière fait grossir la base sans que rien ne le dise.
        const { rows: lignes } = await pool.query(
          `SELECT count(*)::int AS n FROM lignes_passage WHERE passage_id = $1`,
          [id]
        );
        assert.equal(lignes[0].n, 0, "des lignes survivent à la fiche supprimée");
        return;
      }
    }
    assert.fail("la fiche est toujours en base une fois le tiroir refermé");
  });

  await test("L'endroit où la fiche se compose reste atteignable depuis la liste", async () => {
    // **Sa remarque du 24 août 2026** : *« Avant, il y avait un endroit où je
    // pouvais créer ma fiche sur mesure […]. Aujourd'hui, cet endroit a
    // disparu. »* Il n'avait pas disparu — il ne s'affichait QUE sur une fiche
    // vide, c'est-à-dire jamais après le premier jour.
    //
    // **Le contrôle vise l'ADRESSE, pas le libellé** (`CLAUDE.md` §5 bis) : le
    // jour où il fait changer le mot, c'est le chemin qui doit rester tenu.
    //
    // **La porte a REMONTÉ le 26 août 2026** — sous le titre, en premier, à sa
    // demande —, et elle a changé d'adresse en quittant les Réglages. Ce que ce
    // contrôle défend n'a pas bougé pour autant : depuis la liste, on doit
    // pouvoir aller composer sa fiche.
    await page.goto(`${BASE}/paysage/fiche`, { waitUntil: "networkidle" });
    const porte = page.locator('a[href="/paysage/fiche/composer"]');
    assert.ok(
      (await porte.count()) > 0,
      "la liste ne mène plus nulle part pour composer sa fiche — c'est le défaut du 24 août"
    );
    await capturer(page, "12-liste-avec-la-porte-du-modele");

    await porte.first().click();
    await page.waitForURL(`${BASE}/paysage/fiche/composer`, { timeout: 30_000 });
  });

  await context.close();
  await browser.close();
  // Pas de `nettoyer()` ici : voir le commentaire de la fonction — le rapport
  // envoyé sert de matière à la garde des pages publiques.

  console.log(`\n${passed} réussis, ${failed} échoués`);
  await pool.end();
  if (failed > 0) process.exit(1);
}

main().catch(async (err) => {
  console.error(err);
  await nettoyer().catch(() => {});
  await pool.end();
  process.exit(1);
});
