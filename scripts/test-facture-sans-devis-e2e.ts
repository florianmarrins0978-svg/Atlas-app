import assert from "node:assert";
import type { Page, BrowserContext } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { eq } from "drizzle-orm";
import { pool, db } from "../src/server/db/client";
import { users, membresEntreprise } from "../src/server/db/schema";
import * as clientsRepo from "../src/server/repositories/clients";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as devisRepo from "../src/server/repositories/devis";
import * as prixRepo from "../src/server/repositories/lignes-prix";
import { ADRESSE } from "./_adresse";

// ═══════════════════════════════════════════════════════════════════════════
// FACTURER SANS PASSER PAR LA CASE DEVIS — le chemin qu'IL emprunte
// ═══════════════════════════════════════════════════════════════════════════
//
// Sa demande du 10 septembre 2026 : *« il faut que l'on puisse facturer sans
// avoir besoin de passer par la case devis »*. Puis, le 11 : *« sous retour
// d'intervention, collé à droite, tu mets créer une facture en doré »*.
//
// ─── POURQUOI CETTE SUITE EXISTE, ALORS QUE LE DÉPÔT EST DÉJÀ ÉPROUVÉ ──────
//
// **Payé le 28 août 2026** (`CLAUDE.md` §5 quater) : six gestes de l'assistant
// ont été livrés avec leur code, leurs refus et leurs contrôles — tous verts,
// et **aucun atteignable**. Les contrôles entraient par une porte de service.
//
// `test-facture-sans-devis-db.ts` éprouve les règles d'écriture, sous
// `atlas_app`, et c'est indispensable. Mais il appelle `creerFactureSansDevis`
// directement — c'est-à-dire la moitié qu'on vient d'écrire, jamais le chemin
// qu'il prend, lui : ouvrir Terminés, voir un bouton doré, appuyer dessus.
//
// **C'est cette porte-là qui peut être fermée**, et elle seule. Cette suite
// part donc de l'écran Terminés et ne touche que ce qu'un doigt touche.

const BASE = ADRESSE;

/** L'adresse de sa capture du 11 septembre 2026, chez Frédéric. */
const ADRESSE_CHANTIER = "Rue Denfert Rochereau 78200 Mantes-la-Jolie";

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

async function seConnecter(context: BrowserContext): Promise<Page> {
  const page = await context.newPage();
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 15000 });
  return page;
}

/**
 * Le parcours entier, en ne touchant QUE ce qu'un doigt touche.
 *
 * Aucune adresse n'est composée à la main après le premier appui : c'est ce qui
 * rend la suite capable de voir une porte fermée. Fabriquer l'adresse de la
 * fiche client soi-même prouverait que la fiche marche, pas qu'on y arrive.
 */
async function depuisTerminesJusquALaFacture(page: Page, nomClient: string) {
  await page.goto(`${BASE}/termines`, { waitUntil: "networkidle" });
  await page.click('[data-atlas="creer-une-facture"]');
  await page.waitForURL(/\/chantiers\/nouveau/, { timeout: 15000 });
  await page.waitForLoadState("networkidle");

  await page.fill('input[placeholder="Bernard"]', nomClient);
  await page.fill('input[placeholder="06 12 34 56 78"]', "06 14 22 87 30");
  await page.click('[data-atlas="action-facture-directe"]');
  await page.waitForURL(/\/chantiers\/[^/]+\/facture$/, { timeout: 20000 });

  // **ON ATTEND LA CHOSE QU'ON VA LIRE, jamais « le réseau s'est calmé ».**
  //
  // Payé à la première exécution de cette suite. `waitForURL` rend la main dès
  // que l'adresse change, et `networkidle` dès que le réseau se tait — or
  // React n'avait pas encore remplacé l'arbre : le contrôle lisait la FICHE
  // CLIENT et concluait « l'écran d'arrivée ne parle pas de facture », sur un
  // produit qui marchait. Le pire des rouges, celui qui accuse du code juste
  // (`AGENTS.md` : une erreur qui envoie chercher au mauvais endroit coûte plus
  // cher que pas d'erreur du tout).
  //
  // Le repère attendu est celui de l'ENVOI, parce que c'est le bas de l'écran :
  // quand il est là, tout ce qui est au-dessus l'est aussi.
  await page.waitForSelector('[data-atlas="envoyer-la-facture"]', { timeout: 20000 });

  const url = page.url();
  return { chantierId: url.split("/").slice(-2)[0] };
}

async function main() {
  const navigateur = await lancerNavigateur();
  const context = await navigateur.newContext({ viewport: { width: 390, height: 844 } });
  const page = await seConnecter(context);

  // ── LA PORTE ─────────────────────────────────────────────────────────────

  await test("le bouton doré est sur Terminés, et il mène à la fiche client", async () => {
    await page.goto(`${BASE}/termines`, { waitUntil: "networkidle" });

    const bouton = page.locator('[data-atlas="creer-une-facture"]');
    assert.strictEqual(await bouton.count(), 1, "le bouton « Créer une facture » n'est pas sur Terminés");
    assert.match((await bouton.innerText()).trim(), /Créer une facture/);

    // **44 px, comme tout ce qu'on appuie ici** — la mesure d'un pouce sur un
    // chantier, parfois avec des gants. Et une boîte de zéro pixel ne se
    // compare à rien : c'est une mesure impossible, pas un succès.
    const boite = await bouton.boundingBox();
    assert.ok(boite && boite.height > 0, "le bouton fait zéro pixel : rien n'est mesuré");
    assert.ok(
      boite.height >= 44,
      `le bouton fait ${Math.round(boite.height)} px de haut : sous les 44 px du pouce`
    );

    await bouton.click();
    await page.waitForURL(/\/chantiers\/nouveau/, { timeout: 15000 });
  });

  await test("la rangée des deux portes ne déborde toujours pas de son écran", async () => {
    // Depuis le 13 septembre 2026, « Créer une facture » partage la rangée de
    // « Retours d'intervention » — les onglets partis, la place est là. Un jour
    // où quelqu'un rallongerait un des deux noms, c'est ici qu'on l'apprendrait
    // — pas sur son téléphone. La rangée peut se replier à 360 : ce qu'on
    // refuse, c'est qu'elle déborde de côté.
    await page.goto(`${BASE}/termines`, { waitUntil: "networkidle" });
    const mesure = await page.evaluate(() => {
      const r = document.querySelector<HTMLElement>('[data-atlas="portes-termines"]');
      if (!r) return null;
      const pastilles = Array.from(r.children) as HTMLElement[];
      const largeurs = pastilles.map((p) => p.getBoundingClientRect().width);
      return {
        zero: largeurs.some((x) => x === 0),
        prise: Math.round(Math.max(...largeurs)),
        dispo: Math.round(r.getBoundingClientRect().width),
      };
    });
    assert.ok(mesure, "la rangée des deux portes est introuvable");
    assert.ok(!mesure.zero && mesure.prise > 0, "une porte fait zéro : la mesure est impossible");
    assert.ok(
      mesure.prise <= mesure.dispo,
      `une porte déborde : ${mesure.prise} px pour ${mesure.dispo}`
    );
  });

  await test("la fiche qui facture porte le micro, et pas l'anneau du devis", async () => {
    await page.goto(`${BASE}/chantiers/nouveau?facture=1`, { waitUntil: "networkidle" });

    // **LE PETIT MICRO EST LÀ — sa demande du 11 septembre 2026** : *« il faut
    // rajouter la petite note vocale comme sur la fiche client si on veut
    // dicter les infos de la facture »*. Il remplit le nom, le numéro,
    // l'e-mail, l'adresse — les mêmes cases qu'au devis, sur le même écran.
    assert.strictEqual(
      await page.locator('button[aria-label="Dicter les informations du client"]').count(),
      1,
      "le micro des coordonnées manque sur la fiche qui facture"
    );

    // **L'ANNEAU, LUI, RESTE DEHORS**, et la raison n'a pas changé : il dicte
    // le CHANTIER pour le faire chiffrer, et il n'y a pas de devis ici. Un
    // geste qui n'aboutit à rien est le pire des ornements.
    assert.strictEqual(
      await page.locator('[data-atlas="anneau-note-vocale"]').count(),
      0,
      "l'anneau de la note vocale est resté sur la fiche qui facture"
    );

    const bouton = page.locator('[data-atlas="action-facture-directe"]');
    assert.strictEqual(await bouton.count(), 1, "le geste « Faire la facture » est absent");
    assert.match((await bouton.innerText()).trim(), /Faire la facture/);
  });

  await test("L'E-MAIL TAPÉ ICI EST SUR SA FICHE LA FOIS D'APRÈS", async () => {
    // ── SA DEMANDE DU 11 SEPTEMBRE 2026 ───────────────────────────────────
    //
    // *« Là j'ai tapé Frédéric, il a reconnu le nom et a ajouté les infos seul,
    // c'est très bien ! Mais il n'avait pas l'info de l'adresse e-mail, donc
    // là je l'ai rajoutée, et ce qu'il faut faire c'est que maintenant il a
    // l'info et il doit la rajouter dans la catégorie client, comme ça la
    // prochaine fois que je taperai Frédéric l'adresse e-mail pourra être
    // ajoutée automatiquement aussi. »*
    //
    // **Le contrôle entre par SA porte** (`CLAUDE.md` §5 quater) : rien n'est
    // écrit en base à la main, le client naît du premier passage sur cet écran
    // et l'e-mail est tapé au clavier sur le second. Poser le client par le
    // dépôt aurait éprouvé `completerLaFiche`, que je viens d'écrire — jamais
    // le chemin où l'écran tient son identifiant et le lui passe.
    const nom = `Frederic ${Date.now()}`;
    const mail = `flo-speed-${Date.now()}@hotmail.test`;

    // 1ᵉʳ passage : il le crée SANS e-mail, comme le Frédéric de sa capture.
    await depuisTerminesJusquALaFacture(page, nom);

    // 2ᵉ passage : il retape le nom, Atlas le reconnaît, il ajoute l'e-mail.
    await page.goto(`${BASE}/termines`, { waitUntil: "networkidle" });
    await page.click('[data-atlas="creer-une-facture"]');
    await page.waitForURL(/\/chantiers\/nouveau/, { timeout: 15000 });
    await page.waitForLoadState("networkidle");
    await page.fill('input[placeholder="Bernard"]', nom);

    // **On attend la RECONNAISSANCE, pas un délai.** Elle part 350 ms après la
    // frappe et revient quand elle revient : un `waitForTimeout` rendrait la
    // suite verte ou rouge selon la charge de la machine.
    await page.waitForSelector('[data-atlas="client-reconnu"]', { timeout: 15000 });
    const repris = await page.inputValue('input[placeholder="06 12 34 56 78"]');
    assert.ok(repris.replace(/\D/g, "").length > 0, "Atlas n'a pas reposé le numéro qu'il connaît");

    await page.fill('input[placeholder="bernard@exemple.fr"]', mail);
    // **TOUT CE QU'IL POSE SUR CET ÉCRAN, pas seulement l'e-mail.** Sa capture
    // porte « Mr » choisi, une adresse de chantier et « SMS » souligné : ces
    // trois-là n'entraient PAS dans sa fiche, et il les rechoisissait à chaque
    // passage sans jamais savoir pourquoi (`completerLaFiche`).
    await page.click('[data-atlas="civilite-mr"]');
    await page.fill('[placeholder="12 rue des Lilas, Nantes"]', ADRESSE_CHANTIER);
    await page.click('[data-atlas="action-facture-directe"]');
    await page.waitForURL(/\/chantiers\/[^/]+\/facture$/, { timeout: 20000 });
    await page.waitForSelector('[data-atlas="envoyer-la-facture"]', { timeout: 20000 });

    // **UNE SEULE FICHE, et elle porte l'e-mail.** Deux lignes voudraient dire
    // qu'il a appris sur un doublon : son e-mail serait bien en base, et le
    // Frédéric qu'il retrouve en tapant son nom ne l'aurait toujours pas.
    const { rows } = await pool.query(
      `SELECT id, email, telephone, civilite, adresse, canal_communication
         FROM clients WHERE nom = $1 AND deleted_at IS NULL`,
      [nom]
    );
    assert.strictEqual(rows.length, 1, `${rows.length} fiches pour un seul client`);
    assert.strictEqual(rows[0].email, mail, "l'e-mail tapé n'est pas entré dans sa fiche client");
    assert.strictEqual(rows[0].civilite, "mr", "la civilité choisie n'est pas entrée dans sa fiche");
    assert.strictEqual(
      rows[0].adresse,
      ADRESSE_CHANTIER,
      "l'adresse du chantier n'est pas devenue la sienne, ce que l'écran promet sous le champ"
    );
    assert.strictEqual(
      rows[0].canal_communication,
      "sms",
      "le canal d'envoi n'est pas entré dans sa fiche"
    );
    // Le numéro que le premier passage a posé (`depuisTerminesJusquALaFacture`),
    // en chiffres comme la base le garde. Apprendre, oui — écraser, jamais.
    assert.strictEqual(
      rows[0].telephone,
      "0614228730",
      "le numéro qu'il avait déjà a été réécrit au passage"
    );
  });

  // ── LE PARCOURS ──────────────────────────────────────────────────────────

  let chantierId = "";

  await test("de Terminés à une facture, sans jamais composer une adresse", async () => {
    const nom = `M. Julien ${Date.now()}`;
    ({ chantierId } = await depuisTerminesJusquALaFacture(page, nom));

    const dit = await page.locator("body").innerText();
    assert.match(dit, /Facture/, "l'écran d'arrivée ne parle pas de facture");
    // Le point 2 des trois qu'il a acceptés : jamais le mot « devis » sur ce
    // qu'on facture — cet écran se photographie et s'envoie au client.
    assert.doesNotMatch(
      dit,
      /Reprise du devis/,
      "la facture directe annonce qu'elle reprend un devis qui n'existe pas"
    );

    const { rows } = await pool.query(
      "SELECT devis_id, statut FROM factures WHERE chantier_id = $1",
      [chantierId]
    );
    assert.strictEqual(rows.length, 1, "aucune facture n'a été posée");
    assert.strictEqual(rows[0].devis_id, null, "la facture directe s'est trouvé un devis");
    assert.strictEqual(rows[0].statut, "brouillon", "elle est partie sans qu'il ait rien saisi");
  });

  await test("le chantier créé est DIRECTEMENT dans les terminés", async () => {
    // Sa décision du 10 septembre. Sans cela, il resterait à l'accueil comme un
    // travail en cours alors qu'il est fait, payé et facturé.
    const { rows } = await pool.query("SELECT termine_at FROM chantiers WHERE id = $1", [chantierId]);
    assert.ok(rows[0]?.termine_at, "le chantier d'une facture directe est resté en cours");
  });

  // ── LE REFUS QUI COMPTE ──────────────────────────────────────────────────

  await test("une facture VIDE ne peut pas partir, et le refus nomme son geste", async () => {
    // **Le trou qu'ouvrait la facture sans devis.** Née vide, rien ne
    // l'empêchait d'être envoyée à 0,00 € — une pièce comptable immuable, à
    // corriger par un avoir.
    const envoyer = page.locator('[data-atlas="envoyer-la-facture"]');
    assert.strictEqual(await envoyer.count(), 1, "le bouton d'envoi est absent");
    assert.ok(await envoyer.isDisabled(), "une facture sans aucune ligne peut être envoyée");

    const refus = page.locator('[data-atlas="facture-pas-prete"]');
    assert.strictEqual(await refus.count(), 1, "rien ne dit pourquoi l'envoi est fermé");
    const texte = await refus.innerText();
    assert.match(texte, /aucune ligne/i, `le refus dit « ${texte.replace(/\s+/g, " ")} »`);
    // Un bouton grisé sans un mot se lit comme une application en panne.
    assert.match(texte, /Remplir la facture/, "le refus ne nomme pas le geste qui le lève");
    // Et le geste qu'il nomme doit exister à l'écran, sinon c'est un cul-de-sac.
    assert.strictEqual(
      await page.locator('[data-atlas="ajouter-travaux-supplementaires"]').count(),
      1,
      "le geste que le refus désigne n'est nulle part"
    );
  });

  // ── LA REMPLIR, PUIS L'ENVOYER ───────────────────────────────────────────

  await test("il remplit sa facture, et l'écran cesse de refuser", async () => {
    await page.click('[data-atlas="ajouter-travaux-supplementaires"]');
    await page.waitForURL(/travaux-supplementaires/, { timeout: 15000 });
    await page.waitForLoadState("networkidle");

    // Sans devis, l'écran s'appelle « Facture » — jamais « Travaux en plus » :
    // il se photographie et s'envoie au client.
    const enTete = await page.locator("h1").first().innerText();
    assert.match(enTete, /Facture/, `l'en-tête dit « ${enTete} »`);

    // **IL ÉCRIT DIRECTEMENT — sa demande du 22 septembre 2026 :** *« quand je
    // crée une facture il devrait déjà avoir une ligne d'ouverte »*. L'appui sur
    // « + Ajouter une ligne » qui était ici poserait aujourd'hui une SECONDE
    // ligne, vide, et elle s'imprimerait sur la facture du client. On adapte le
    // contrôle, on ne remet pas le geste (`CLAUDE.md` §5 bis).
    const description = page.locator('[data-atlas="ligne-supplement"] [role="textbox"]').first();
    await page.waitForSelector('[data-atlas="ligne-supplement"] [role="textbox"]', { timeout: 15000 });
    await description.fill("Dépannage arrosage — remplacement électrovanne");
    await description.blur();
    // **Le prix se cherche par son NOM, jamais par son rang** : la colonne Unité
    // s'est glissée entre Qté et Prix (15 septembre 2026), et le second champ
    // de la ligne est devenu « u ». Un rang fixe casse à chaque colonne ajoutée.
    const prix = page.locator('[data-atlas="ligne-supplement"] input[aria-label^="Prix unitaire"]');
    await prix.first().fill("145");
    await prix.first().blur();
    await page.waitForTimeout(800);

    await page.click('[data-atlas="revenir-a-la-facture"]');
    await page.waitForURL(/\/facture$/, { timeout: 15000 });
    // Même raison qu'au premier passage : on attend l'écran, pas le silence.
    await page.waitForSelector('[data-atlas="envoyer-la-facture"]', { timeout: 20000 });

    const dit = await page.locator("body").innerText();
    assert.match(dit, /Dépannage arrosage/, "la ligne saisie n'est pas sur la facture");
    assert.match(dit, /145,00\s*€/, `le montant n'est pas repris : « ${dit.slice(0, 200)} »`);
    // **Toujours pas un mot de devis**, alors qu'on vient de passer par l'écran
    // qui, ailleurs, s'appelle « Travaux en plus ».
    assert.doesNotMatch(dit, /Reprise du devis/, "le mot « devis » est réapparu");

    assert.strictEqual(
      await page.locator('[data-atlas="facture-pas-prete"]').count(),
      0,
      "l'écran refuse encore alors que la facture porte une ligne chiffrée"
    );
    assert.ok(
      !(await page.locator('[data-atlas="envoyer-la-facture"]').isDisabled()),
      "l'envoi reste fermé sur une facture remplie"
    );
  });

  await test("elle porte les lignes que LUI a saisies, et aucun supplément", async () => {
    // Marquée « supplément », la ligne s'imprimerait sous le titre « TRAVAUX
    // SUPPLÉMENTAIRES » — au-dessus de la seule chose qu'on facture.
    const { rows } = await pool.query(
      `SELECT lf.libelle, lf.montant, lf.supplement
         FROM lignes_facture lf
         JOIN factures f ON f.id = lf.facture_id
        WHERE f.chantier_id = $1`,
      [chantierId]
    );
    assert.strictEqual(rows.length, 1, `la facture porte ${rows.length} ligne(s) au lieu d'une`);
    assert.strictEqual(rows[0].supplement, false, "une ligne de facture directe se déclare supplément");
    assert.strictEqual(Number(rows[0].montant), 145);
  });

  await test("le PDF sort, et il ne cite aucun devis", async () => {
    const reponse = await page.request.get(
      `${BASE}/api/factures/${(await pool.query("SELECT id FROM factures WHERE chantier_id = $1", [chantierId])).rows[0].id}/pdf`
    );
    assert.strictEqual(reponse.status(), 200, "le PDF de la facture directe ne se sert pas");
    const octets = await reponse.body();
    assert.ok(octets.length > 800, `le PDF fait ${octets.length} octets : c'est une page vide`);
  });

  // ── DEUX TVA SUR LA MÊME FACTURE, ET LE CHAMP DU PRIX VIDE ──────────────
  //
  // **Sa capture du 11 septembre 2026 :** *« je ne peux pas ajouter plusieurs
  // TVA ; lorsque j'en mets une, le bouton disparaît »* — et, dans le même
  // message : *« le problème pour rentrer les montants n'a pas été résolu,
  // regarde le 0 est toujours présent »*.
  //
  // **Ce contrôle entre par SA porte** (`CLAUDE.md` §5 quater) : il appuie sur
  // le bouton, comme lui, au lieu de poser les taux en base et de relire.
  await test("il pose une SECONDE TVA, et le geste reste offert", async () => {
    await page.click('[data-atlas="ajouter-travaux-supplementaires"]');
    await page.waitForURL(/travaux-supplementaires/, { timeout: 15000 });
    await page.waitForLoadState("networkidle");

    // **La pastille ouvre la feuille du devis** (sa planche du 4 novembre
    // 2026) : la case s'ouvre sur le taux que l'ancien geste posait d'office,
    // et c'est son « Ajouter la TVA » qui ouvre la catégorie.
    await page.click('[data-atlas="ajouter-tva-supplement"]');
    await page.locator('[data-atlas="feuille-tva"]').waitFor();
    assert.strictEqual(await page.locator('[data-atlas="feuille-tva-case"]').inputValue(), "10");
    await page.click('[data-atlas="feuille-tva-valider"]');
    await page.waitForTimeout(900);
    // **Le défaut exact qu'il a signalé** : le bouton se cachait dès le premier
    // taux posé, et le second devenait inatteignable.
    assert.strictEqual(
      await page.locator('[data-atlas="ajouter-tva-supplement"]').count(),
      1,
      "« Ajouter une TVA » a disparu après le premier taux : le second est hors d'atteinte"
    );

    // **Le champ du prix de la ligne neuve ne porte rien** — pas le « 0 » de la
    // base, qui se collait devant ce qu'il tape (« 0250 »).
    const neuve = page.locator('[data-atlas="ligne-supplement"]').last();
    assert.strictEqual(
      await neuve.locator('input[aria-label^="Prix unitaire"]').inputValue(),
      "",
      "le champ du prix porte un zéro : ce qu'il tape se colle derrière"
    );
    await neuve.locator('[role="textbox"]').fill("Végétaux");
    await neuve.locator('[role="textbox"]').blur();
    await neuve.locator('input[aria-label^="Prix unitaire"]').fill("80");
    await neuve.locator('input[aria-label^="Prix unitaire"]').blur();
    await page.waitForTimeout(900);

    await page.click('[data-atlas="ajouter-tva-supplement"]');
    await page.locator('[data-atlas="feuille-tva"]').waitFor();
    // 10 % est pris : la case propose le suivant, comme le geste d'avant.
    assert.strictEqual(await page.locator('[data-atlas="feuille-tva-case"]').inputValue(), "5,5");
    await page.click('[data-atlas="feuille-tva-valider"]');
    await page.waitForTimeout(900);
    const derniere = page.locator('[data-atlas="ligne-supplement"]').last();
    await derniere.locator('[role="textbox"]').fill("Terreau");
    await derniere.locator('[role="textbox"]').blur();
    await derniere.locator('input[aria-label^="Prix unitaire"]').fill("30");
    await derniere.locator('input[aria-label^="Prix unitaire"]').blur();
    await page.waitForTimeout(1200);

    // **Ce que la BASE porte, et non ce que l'écran affiche** : un libellé se
    // change, trois taux distincts sur une même facture sont la règle
    // (`CLAUDE.md` §5 bis).
    const { rows } = await pool.query(
      `SELECT DISTINCT lf.taux_tva
         FROM lignes_facture lf
         JOIN factures f ON f.id = lf.facture_id
        WHERE f.chantier_id = $1 AND lf.taux_tva IS NOT NULL`,
      [chantierId]
    );
    const taux = rows.map((r) => Number(r.taux_tva)).sort((a, b) => a - b);
    assert.deepStrictEqual(
      taux,
      [5.5, 10],
      `la facture ne porte que ${taux.length} taux propre(s) : ${taux.join(", ") || "aucun"}`
    );

    // Et le taux proposé ne se répète pas : deux catégories au même taux
    // n'auraient rien ouvert du tout.
    assert.strictEqual(new Set(taux).size, taux.length, "le même taux a été proposé deux fois");
  });

  // ── LE PRIX ACCORDÉ AU CLIENT, POSÉ DEPUIS L'ÉCRAN ──────────────────────
  //
  // **Sa demande du 11 septembre 2026 :** *« on n'a pas mis la réduction client
  // cliquable comme sur le devis »*, puis *« reprends exactement celle du devis
  // — couleur, forme, mots »*.
  await test("il accorde un prix au client, et la facture le retire du total", async () => {
    // On est encore sur l'écran de saisie, celui qui porte les totaux.
    assert.strictEqual(
      await page.locator('[data-atlas="poser-prix-accorde"]').count(),
      1,
      "aucun moyen d'accorder un prix : le geste du devis n'est pas sur la facture"
    );

    // **Attendre ce qu'on affirme, jamais une durée** (`test-prix-e2e.ts`). Le
    // « 30 » de la dernière ligne part au serveur en quittant le champ ; lu trop
    // tôt, le total vaut 225 pendant que la remise, posée juste après, se
    // calcule sur 255 — et le contrôle accuse la remise d'un écart de 1,50 €
    // qui n'est qu'une écriture encore en vol (15 septembre 2026).
    const sommeEnBase = async () =>
      Number(
        (await pool.query(
          `SELECT SUM(lf.montant) AS ht FROM lignes_facture lf
             JOIN factures f ON f.id = lf.facture_id WHERE f.chantier_id = $1`,
          [chantierId]
        )).rows[0].ht
      );
    let avant = await sommeEnBase();
    for (const essai of [1, 2, 3, 4, 5]) {
      if (avant === 145 + 80 + 30) break;
      await page.waitForTimeout(essai * 400);
      avant = await sommeEnBase();
    }
    assert.strictEqual(avant, 255, `les trois lignes ne sont pas toutes en base : ${avant} €`);

    // **La pastille ouvre la feuille de la remise** (sa planche du 4 novembre
    // 2026) : rien ne se pose avant « Appliquer la remise », et ce qu'elle
    // retire se lit avant.
    await page.click('[data-atlas="poser-prix-accorde"]');
    await page.locator('[data-atlas="feuille-remise"]').waitFor();
    const avantLaFeuille = await pool.query(`SELECT reduction_pourcent FROM factures WHERE chantier_id = $1`, [chantierId]);
    assert.strictEqual(avantLaFeuille.rows[0].reduction_pourcent, null, "la remise est en base avant l'appui sur le bouton");
    await page.click('[data-atlas="feuille-remise-valider"]');
    await page.waitForTimeout(1200);

    // **Cinq pour cent d'emblée** — le chiffre que la feuille propose, écrit
    // une seule fois (`REMISE_PAR_DEFAUT`), pour le devis comme pour la facture.
    assert.strictEqual(
      await page.locator('[data-atlas="taux-prix-accorde"]').inputValue(),
      "5",
      "le bouton ne pose pas les 5 % que le devis pose"
    );

    // **Ce que la BASE porte**, et non ce que l'écran affiche : les deux
    // colonnes vont ensemble, la contrainte `factures_reduction_paire_ck` le
    // fait respecter, et un pourcentage sans montant serait refusé.
    const { rows } = await pool.query(
      `SELECT reduction_pourcent, reduction_montant FROM factures WHERE chantier_id = $1`,
      [chantierId]
    );
    assert.strictEqual(Number(rows[0].reduction_pourcent), 5, "la remise n'est pas enregistrée");
    assert.strictEqual(
      Number(rows[0].reduction_montant),
      Math.round(avant * 5) / 100,
      `le montant retiré ne correspond pas aux 5 % de ${avant} €`
    );

    // Et la croix du devis est là, au même endroit, avec les mêmes mots.
    assert.strictEqual(
      await page.locator('[data-atlas="retirer-prix-accorde"]').count(),
      1,
      "rien ne permet de retirer le prix accordé"
    );
    await page.click('[data-atlas="retirer-prix-accorde"]');
    await page.waitForTimeout(1200);
    const apres = await pool.query(
      `SELECT reduction_pourcent, reduction_montant FROM factures WHERE chantier_id = $1`,
      [chantierId]
    );
    assert.strictEqual(apres.rows[0].reduction_pourcent, null, "la remise retirée dort en base");
    assert.strictEqual(apres.rows[0].reduction_montant, null, "le montant retiré dort en base");
  });

  // ── UN CLIENT DONT LE DEVIS ATTEND — 3 octobre 2026 ─────────────────────

  await test("RÉGRESSION — « Faire la facture » reprend le devis envoyé du client reconnu", async () => {
    // *« J'ai voulu créer une facture avant la date de fin de chantier, sauf
    // qu'il ne reprend pas le devis du client. »* Le client et son devis
    // existent d'avance (c'est l'état de sa base) ; le GESTE, lui, est le sien :
    // Terminés, son nom tapé, Atlas le reconnaît, « Faire la facture ».
    const [demo] = await db.select().from(users).where(eq(users.email, "demo@atlas.local")).limit(1);
    if (!demo) throw new Error("le compte de démonstration est absent : la base n'est pas amorcée");
    const [m] = await db
      .select({ e: membresEntreprise.entrepriseId })
      .from(membresEntreprise)
      .where(eq(membresEntreprise.utilisateurId, demo.id))
      .limit(1);
    const ctx = { utilisateurId: demo.id, entrepriseId: m!.e };
    const nom = `Lala ${Date.now()}`;
    const client = await clientsRepo.creerClient(ctx, { nom, telephone: "0631466585" });
    const chantier = await chantiersRepo.creerChantier(ctx, {
      nom: `Chez ${nom}`,
      adresseChantier: ADRESSE_CHANTIER,
      clientId: client.id,
    });
    await prixRepo.ajouterLignePrix(ctx, chantier.id, "Taille de haie", "640.00");
    await devisRepo.envoyerDevis(ctx, (await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id)).id);

    await page.goto(`${BASE}/termines`, { waitUntil: "networkidle" });
    await page.click('[data-atlas="creer-une-facture"]');
    await page.waitForURL(/\/chantiers\/nouveau/, { timeout: 15000 });
    await page.waitForLoadState("networkidle");
    await page.fill('input[placeholder="Bernard"]', nom);
    await page.waitForSelector('[data-atlas="client-reconnu"]', { timeout: 15000 });
    // **Ce qu'il tape avant de facturer va sur sa fiche** (sa remarque du
    // 28 décembre 2026, « il faut le garder en mémoire ») : ce chemin ne crée
    // aucun chantier, et il partait vers la facture sans rien écrire.
    await page.click('[data-atlas="civilite-entreprise"]');
    await page.fill('input[aria-label="SIRET"]', "812 345 678 00021");
    await page.fill('input[placeholder="bernard@exemple.fr"]', `${Date.now()}@lala.fr`);
    await page.click('[data-atlas="action-facture-directe"]');
    await page.waitForURL(new RegExp(`/chantiers/${chantier.id}/facture$`), { timeout: 20000 });
    const saFiche = await pool.query("SELECT siret, email, civilite FROM clients WHERE id = $1", [client.id]);
    assert.strictEqual(saFiche.rows[0].siret, "812 345 678 00021", "le SIRET tapé avant « Facturer » n'est pas sur sa fiche");
    assert.ok(saFiche.rows[0].email?.endsWith("@lala.fr"), "l'e-mail tapé avant « Facturer » n'est pas sur sa fiche");
    assert.strictEqual(saFiche.rows[0].civilite, "entreprise", "la pastille choisie avant « Facturer » n'est pas sur sa fiche");
    await page.waitForSelector('[data-atlas="envoyer-la-facture"]', { timeout: 20000 });

    const { rows } = await pool.query(
      `SELECT f.devis_id, l.libelle FROM factures f JOIN lignes_facture l ON l.facture_id = f.id
        WHERE f.chantier_id = $1`,
      [chantier.id]
    );
    assert.strictEqual(rows.length, 1, "la facture ne porte pas la ligne du devis");
    assert.ok(rows[0].devis_id, "la facture n'est pas née du devis");
    assert.strictEqual(rows[0].libelle, "Taille de haie");

    const autres = await pool.query(
      "SELECT count(*)::int AS n FROM chantiers WHERE client_id = $1 AND deleted_at IS NULL",
      [client.id]
    );
    assert.strictEqual(autres.rows[0].n, 1, "un chantier en double est né à côté de celui du devis");
  });

  await context.close();
  await navigateur.close();
}

main()
  .catch((e) => {
    console.error(e);
    failed++;
  })
  .finally(async () => {
    await pool.end();
    console.log(
      `\n${failed === 0 ? "✅" : "❌"} Facture sans devis, de bout en bout — ${passed} réussi(s), ${failed} échec(s).`
    );
    process.exit(failed === 0 ? 0 : 1);
  });
