import { lancerNavigateur } from "./e2e-browser";
import assert from "node:assert/strict";
import { Pool } from "pg";
import { creerPuisFiche } from "./_creer-chantier-e2e";
import { ADRESSE } from "./_adresse";

// Repartir d'un client — PAR SON PARCOURS À LUI, pas par les fonctions.
//
// **CE QUE CETTE SUITE TIENT, ET QUE LES AUTRES NE VOIENT PAS.** La règle des
// prix est éprouvée à part, sans base (`test-reprise-des-prix.ts`), et elle
// resterait verte même si aucun bouton n'existait sur la fiche du client — le
// défaut du 28 août 2026, six gestes livrés verts et aucun atteignable
// (`CLAUDE.md` §5 quater).
//
// Ici on part de là où LE PATRON part : la fiche d'un client, et on touche
// les deux boutons.
//
// Sa décision du 8 septembre 2026 : *« il faut la E car si c'est un client déjà
// enregistré en tant que client on ne va pas recréer une fiche client ! »*, et
// *« si on clique sur refaire il faut que ça se mette au prix d'aujourd'hui »*.
// **Cette seconde moitié a été retirée par lui le 26 septembre 2026** : *« il
// faut reprendre les prix de l'ancien devis ; à la limite demande s'il veut
// qu'on mette les prix à jour, il dit oui ou non, mais pas comme ça sans qu'il
// le sache »*. La reprise garde donc l'ancien prix, et la page du devis pose
// la question (`src/lib/hausse-du-devis.ts`).

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

/**
 * Le prix d'une ligne en base, relu jusqu'à ce qu'il porte la valeur attendue
 * (neuf secondes au plus). L'écran répond à l'appui avant que l'écriture ne
 * soit en base : lire tout de suite accuserait un produit qui a raison.
 * Rend la dernière valeur lue, juste ou non, pour que l'échec dise laquelle.
 */
async function prixEnBase(chantierId: string | null, libelle: string, attendu: number) {
  let lu = { prix: Number.NaN, montant: Number.NaN };
  for (let essai = 0; essai < 30; essai++) {
    const { rows } = await pool.query(
      `SELECT prix_unitaire, montant FROM lignes_prix WHERE chantier_id = $1 AND libelle = $2`,
      [chantierId, libelle]
    );
    lu = { prix: Number(rows[0]?.prix_unitaire), montant: Number(rows[0]?.montant) };
    if (lu.prix === attendu) return lu;
    await new Promise((r) => setTimeout(r, 300));
  }
  return lu;
}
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

async function main() {
  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({ viewport: { width: 390, height: 900 } });
  const page = await contexte.newPage();

  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 20_000 });

  // Un patronyme unique par exécution : la base n'est pas vidée entre deux
  // passages, et un homonyme laissé par la précédente fausserait le compte.
  const nom = `Roussel ${Date.now()}`;

  // ── Un premier chantier chez lui, avec une ligne de prix ────────────────
  await page.goto(`${BASE}/chantiers/nouveau`, { waitUntil: "networkidle" });
  await page.fill('input[placeholder="Bernard"]', nom);
  const premier = await creerPuisFiche(page);
  await page.waitForURL(/\/chantiers\/[0-9a-f-]{36}/, { timeout: 15_000 });

  // La ligne est posée en base plutôt qu'à l'écran : ce que cette suite éprouve
  // est la REPRISE, pas la saisie d'un devis, qui a ses propres suites.
  const { rows: infoChantier } = await pool.query(
    `SELECT entreprise_id, client_id FROM chantiers WHERE id = $1`,
    [premier]
  );
  assert.equal(infoChantier.length, 1, "le premier chantier n'est pas en base");
  const entrepriseId = infoChantier[0].entreprise_id as string;
  const clientId = infoChantier[0].client_id as string;
  assert.ok(clientId, "le premier chantier n'a pas de client rattaché");

  // Un tarif à SON nom, et une ligne posée SOUS ce tarif : c'est ce couple qui
  // permet de voir la retarification.
  const intitule = `Taille de haie ${Date.now()}`;
  await pool.query(
    `INSERT INTO tarifs (entreprise_id, intitule, prix, unite) VALUES ($1, $2, '17.50', 'ml')`,
    [entrepriseId, intitule]
  );
  await pool.query(
    `INSERT INTO lignes_prix (entreprise_id, chantier_id, libelle, quantite, prix_unitaire, montant, unite, ordre)
     VALUES ($1, $2, $3, '40', '17.50', '700.00', 'ml', 0)`,
    [entrepriseId, premier, intitule]
  );
  // Une ligne chiffrée À LA MAIN, qu'aucun tarif ne porte : c'est le cas
  // ordinaire, et c'est celui qu'un zèle mal placé transformerait en « à
  // chiffrer », obligeant à ressaisir presque tout le devis.
  await pool.query(
    `INSERT INTO lignes_prix (entreprise_id, chantier_id, libelle, quantite, prix_unitaire, montant, ordre)
     VALUES ($1, $2, 'Traitement anti-mousse', '1', '120.00', '120.00', 1)`,
    [entrepriseId, premier]
  );

  // ── CE QUI ALLUME « DERNIER DEVIS » : un devis, et rien de plus ────────
  //
  // **Cette suite exigeait un chantier TERMINÉ jusqu’au 9 septembre 2026**, et
  // elle avait tort avec le code : le bouton tenait au dernier chantier fini,
  // et le patron l’a vu manquer sur la fiche d’un client qui portait un devis
  // de l’avant-veille. Un devis envoyé n’est pas un chantier fini.
  //
  // Le devis posé ci-dessous suffit donc, et c’est ce qu’on éprouve.
  // **Le chantier en porte déjà un, en brouillon** : on l’envoie, parce que
  // seuls les devis ENVOYÉS entrent dans la colonne de sa fiche — et que le
  // bouton se lit sur cette même liste, pour qu’il n’y ait qu’une vérité.
  // **On attend le devis en base, pas un délai** : l'adresse change dès que
  // l'écran commence à arriver, et le brouillon se crée pendant son rendu.
  // Depuis que chaque écran vérifie d'abord le compte et le rôle (audit E8),
  // ce rendu prend quelques requêtes de plus : la suite lisait la base avant
  // lui, et concluait « aucun devis ».
  for (let i = 0; i < 50; i++) {
    const { rowCount } = await pool.query(`SELECT 1 FROM devis WHERE chantier_id = $1`, [premier]);
    if (rowCount) break;
    await page.waitForTimeout(200);
  }
  const { rowCount: envoyes } = await pool.query(
    `UPDATE devis SET statut = 'envoye', date_emission = CURRENT_DATE
      WHERE chantier_id = $1`,
    [premier]
  );
  assert.ok(envoyes && envoyes > 0, "le chantier n’a aucun devis à envoyer");

  // ── LE TARIF MONTE, entre les deux chantiers ────────────────────────────
  await pool.query(`UPDATE tarifs SET prix = '18.20' WHERE entreprise_id = $1 AND intitule = $2`, [
    entrepriseId,
    intitule,
  ]);

  // ── Sa fiche porte-t-elle les deux gestes ? ─────────────────────────────
  await page.goto(`${BASE}/clients/${clientId}`, { waitUntil: "networkidle" });

  await cas("la fiche du client offre « Dernier devis » et « Nouveau devis »", async () => {
    await assert.doesNotReject(
      page.getByRole("button", { name: "Dernier devis" }).waitFor({ state: "visible", timeout: 10_000 }),
      "le bouton « Dernier devis » n'est pas sur la fiche du client"
    );
    await assert.doesNotReject(
      page
        .getByRole("button", { name: "Nouveau devis" })
        .waitFor({ state: "visible", timeout: 10_000 }),
      "le bouton « Nouveau devis » n'est pas sur la fiche du client"
    );
  });

  // ── « Dernier devis » : la VRAIE page du devis, à ses anciens prix ──────
  let refait: string | null = null;

  await cas("« Refaire » ouvre la VRAIE page du devis, pas un récapitulatif", async () => {
    await page.getByRole("button", { name: "Dernier devis" }).click();
    // Sa règle du 8 septembre : *« si l'utilisateur veut rajouter des lignes,
    // modifier des prix, rajouter une TVA ou faire un prix au client, il peut
    // le faire qu'à partir de la page devis la vraie ! »*
    await page.waitForURL(/\/chantiers\/[0-9a-f-]{36}\/devis-complet/, { timeout: 20_000 });
    refait = page.url().match(/chantiers\/([0-9a-f-]{36})/)?.[1] ?? null;
    assert.ok(refait, "l'adresse ne porte pas d'identifiant de chantier");
    assert.notEqual(refait, premier, "« Refaire » a rouvert l'ANCIEN chantier au lieu d'en créer un");
  });

  await cas("le chantier refait est chez LE MÊME client — aucune fiche recréée", async () => {
    const { rows } = await pool.query(`SELECT client_id FROM chantiers WHERE id = $1`, [refait]);
    assert.equal(rows.length, 1, "le chantier refait n'est pas en base");
    assert.equal(
      rows[0].client_id,
      clientId,
      "le chantier refait porte un AUTRE client : une fiche a été recréée"
    );
    // Et l'on compte les fiches à ce nom : sa crainte exacte, mesurée.
    const { rows: doublons } = await pool.query(
      `SELECT count(*)::int AS n FROM clients WHERE entreprise_id = $1 AND nom = $2 AND deleted_at IS NULL`,
      [entrepriseId, nom]
    );
    assert.equal(doublons[0].n, 1, `il existe ${doublons[0].n} fiches au nom de ${nom}`);
  });

  await cas("le tarif qui a monté ne change RIEN sans lui : l'ancien prix reste", async () => {
    const { rows } = await pool.query(
      `SELECT prix_unitaire, montant, prix_ancien, prix_grille FROM lignes_prix WHERE chantier_id = $1 AND libelle = $2`,
      [refait, intitule]
    );
    assert.equal(rows.length, 1, "la ligne du tarif n'a pas été reprise");
    assert.equal(Number(rows[0].prix_unitaire), 17.5, "le prix a changé sans qu'il le sache");
    assert.equal(Number(rows[0].montant), 700, "le montant a changé sans qu'il le sache");
    assert.equal(Number(rows[0].prix_ancien), 17.5, "la ligne n'est pas marquée reprise");
    assert.equal(Number(rows[0].prix_grille), 18.2, "le tarif du jour n'est pas proposé");
  });

  await cas("la ligne chiffrée à la main GARDE son prix — elle n'est pas effacée", async () => {
    const { rows } = await pool.query(
      `SELECT prix_unitaire, a_chiffrer FROM lignes_prix WHERE chantier_id = $1 AND libelle = 'Traitement anti-mousse'`,
      [refait]
    );
    assert.equal(rows.length, 1, "la ligne sans tarif n'a pas été reprise");
    assert.equal(Number(rows[0].prix_unitaire), 120, "son prix a été perdu");
    assert.equal(rows[0].a_chiffrer, false, "elle a été marquée « à chiffrer » sans raison");
  });

  await cas("la quantité relevée sur le chantier n'a pas bougé", async () => {
    const { rows } = await pool.query(
      `SELECT quantite FROM lignes_prix WHERE chantier_id = $1 AND libelle = $2`,
      [refait, intitule]
    );
    assert.equal(Number(rows[0].quantite), 40, "la quantité a été recalculée");
  });

  // Son geste, par la porte d'entrée (`CLAUDE.md` §5 quater) : il lit la
  // question, il répond, et le prix suit.
  await cas("la page lui DEMANDE, et « Mettre à jour » pose le tarif du jour", async () => {
    await page.getByText("Votre grille a changé").waitFor({ timeout: 15_000 });
    await page.getByRole("button", { name: "Mettre à jour" }).click();
    await page.getByText("Prix mis à jour.").waitFor({ timeout: 15_000 });
    // L'écran répond à l'appui ; l'écriture part au serveur juste derrière.
    const ligne = await prixEnBase(refait, intitule, 18.2);
    assert.equal(ligne.prix, 18.2, "« Mettre à jour » n'a pas posé le tarif du jour");
    assert.equal(ligne.montant, 728, "le montant n'a pas suivi");
  });

  await cas("« + 10 % » monte les lignes reprises, arrondi au centime", async () => {
    await page.getByRole("button", { name: "+ 10 %" }).click();
    await page.waitForFunction(
      () => document.querySelector('[data-atlas="hausse-reprise"] [aria-pressed="true"]') !== null,
      null,
      { timeout: 15_000 }
    );
    const { prix } = await prixEnBase(refait, intitule, 20.02);
    assert.equal(prix, 20.02, "18,20 € plus 10 % doit donner 20,02 €");
    const { rows: main } = await pool.query(
      `SELECT prix_unitaire FROM lignes_prix WHERE chantier_id = $1 AND libelle = 'Traitement anti-mousse'`,
      [refait]
    );
    assert.equal(Number(main[0].prix_unitaire), 132, "la ligne chiffrée à la main, reprise, monte aussi : 120 € plus 10 %");
  });

  // ── « Nouveau devis » : ses coordonnées déjà posées ────────────────────
  await cas("« Nouveau devis » ouvre la fiche client avec son nom déjà écrit", async () => {
    await page.goto(`${BASE}/clients/${clientId}`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Nouveau devis" }).click();
    await page.waitForURL(/\/chantiers\/nouveau\?client=/, { timeout: 20_000 });
    const saisi = await page.inputValue('input[placeholder="Bernard"]');
    assert.equal(saisi, nom, `la case du nom porte « ${saisi} » au lieu de « ${nom} »`);
  });

  // **L'anneau de dictée doit être là**, c'est le point de sa phrase : *« c'est
  // exactement la page fiche client qui doit apparaître avec la note vocale
  // verte ! »* Un écran de coordonnées sans l'anneau ne serait pas cette page.
  await cas("la note vocale est bien sur cet écran", async () => {
    const anneau = page.locator('[data-atlas="anneau-note-vocale"], [data-atlas="dictee-envoyer"], .atlas-dictee');
    assert.ok(
      (await anneau.count()) > 0,
      "aucun objet de dictée sur l'écran ouvert par « Nouveau devis »"
    );
  });

  await cas("aucun chantier fantôme n'est né du simple appui", async () => {
    const { rows } = await pool.query(
      `SELECT count(*)::int AS n FROM chantiers WHERE client_id = $1 AND deleted_at IS NULL`,
      [clientId]
    );
    // Le premier, et celui de « Refaire ». Pas un troisième : « Nouveau devis »
    // ne crée qu'au premier geste réel (`assurerChantier`).
    assert.equal(rows[0].n, 2, `${rows[0].n} chantiers chez ce client au lieu de 2`);
  });

  // Sa règle du 29 septembre 2026 : *« tout ce qui est devis, contrat
  // d'entretien, dernier devis ou autre doivent arriver là »*. Le devis de
  // « Dernier devis » se retrouve dans « Vos chantiers », comme les autres.
  await cas("le devis de « Dernier devis » est dans « Vos chantiers »", async () => {
    await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
    assert.equal(
      await page.locator(`a.atlas-brin[href*="${refait}"]`).count(),
      1,
      "le chantier de « Dernier devis » n'est pas sur l'accueil"
    );
  });

  // **« Nouveau devis » reprend les numéros de la fiche**, comme son téléphone
  // et son adresse (trouvaille 1 de la sixième revue du lot « Ce que vous
  // facturez », 27 décembre 2026). Ses cases partaient vides : la fiche d'une
  // entreprise s'ouvrait sur « Entreprise » et une case SIRET vide, et le
  // numéro qu'on y tapait était ignoré (`completerLaFiche` ne complète que le
  // vide). Deux fiches posées en base : ce que l'on éprouve est la reprise.
  const ficheEnBase = async (
    nom: string,
    civilite: string | null,
    numeros: { siret: string | null; numeroTva?: string; codeService?: string; aLEtranger?: boolean }
  ) => {
    const { rows } = await pool.query<{ id: string }>(
      `INSERT INTO clients (entreprise_id, nom, civilite, siret, numero_tva, code_service, a_l_etranger)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [entrepriseId, nom, civilite, numeros.siret, numeros.numeroTva ?? null, numeros.codeService ?? null, numeros.aLEtranger ?? null]
    );
    return rows[0].id;
  };

  await cas("« Nouveau devis » d'une entreprise montre le SIRET et le n° TVA de sa fiche", async () => {
    const id = await ficheEnBase(`SARL Les Platanes ${Date.now()}`, "entreprise", {
      siret: "73282932000074",
      numeroTva: "FR44732829320",
    });
    await page.goto(`${BASE}/chantiers/nouveau?client=${id}`, { waitUntil: "networkidle" });
    assert.equal(await page.getByLabel("SIRET", { exact: true }).inputValue(), "73282932000074");
    assert.equal(await page.getByLabel("N° TVA intracommunautaire").inputValue(), "FR44732829320");
  });

  await cas("« Nouveau devis » d'un client public montre son code service", async () => {
    const id = await ficheEnBase(`Mairie de Rezé ${Date.now()}`, "public", {
      siret: "21440001200016",
      codeService: "SERV-VOIRIE",
    });
    await page.goto(`${BASE}/chantiers/nouveau?client=${id}`, { waitUntil: "networkidle" });
    assert.equal(await page.getByLabel("SIRET", { exact: true }).inputValue(), "21440001200016");
    assert.equal(await page.getByLabel("Code service").inputValue(), "SERV-VOIRIE");
  });

  // Une entreprise à l'étranger garde sur sa fiche le SIRET d'avant la case,
  // caché, que ses pièces n'impriment pas (`casesDuClient`) : « Nouveau devis »
  // ne le montre pas davantage. La rangée des numéros s'ouvre sur le SIRET :
  // son n° TVA seul à la création est un écran à dessiner, s'il le veut ; il
  // reste sur sa fiche, et rien ne bloque la création.
  await cas("« Nouveau devis » d'une entreprise à l'étranger n'ouvre pas le SIRET caché de sa fiche", async () => {
    const id = await ficheEnBase(`Gartenbau Weber ${Date.now()}`, "entreprise", {
      siret: "73282932000074",
      numeroTva: "DE123456789",
      aLEtranger: true,
    });
    await page.goto(`${BASE}/chantiers/nouveau?client=${id}`, { waitUntil: "networkidle" });
    assert.equal(await page.getByLabel("SIRET", { exact: true }).count(), 0, "la case SIRET d'une entreprise à l'étranger est ouverte");
    assert.equal(await page.locator('[role="alert"]').filter({ hasText: /SIRET|TVA/ }).count(), 0, "un numéro de sa fiche bloque la création");
  });

  // Reconnue en tapant son nom, la même : le serveur jette le SIRET d'une
  // entreprise à l'étranger (`completerSaFicheDeLaSaisie`), une case ouverte
  // ici le prendrait pour rien (revue de la batterie commune du 28 décembre
  // 2026). « Entreprise » touchée d'abord ouvre la case : c'est sa fiche, et
  // elle seule, qui la referme ; « Ce n'est pas lui » la rend.
  await cas("tapée, une entreprise à l'étranger reconnue referme la case SIRET, « Ce n'est pas lui » la rend", async () => {
    const nom = `Gartenbau Krause ${Date.now()}`;
    await ficheEnBase(nom, "entreprise", { siret: "73282932000074", numeroTva: "DE123456789", aLEtranger: true });
    await page.goto(`${BASE}/chantiers/nouveau`, { waitUntil: "networkidle" });
    await page.locator('[data-atlas="civilite-entreprise"]').click();
    const caseSiret = page.getByLabel("SIRET", { exact: true });
    await caseSiret.waitFor({ state: "visible", timeout: 10_000 });
    await page.fill('input[placeholder="Bernard"]', nom);
    await page.locator('[data-atlas="client-reconnu"]').waitFor({ state: "visible", timeout: 15_000 });
    await caseSiret.waitFor({ state: "detached", timeout: 10_000 });
    await page.locator('[data-atlas="ce-n-est-pas-lui"]').click();
    await caseSiret.waitFor({ state: "visible", timeout: 10_000 });
  });

  // **La pastille que le nom dit, comme sur sa fiche** (sa réponse du
  // 28 décembre 2026 : *« non pas besoin de planche je te fais confiance »*).
  // « SARL Les Tilleuls » sans pastille ouvrait « Nouveau devis » sans
  // « Entreprise », donc sans la case de son SIRET, quand « Ses coordonnées »
  // l'allume (`ficheAOuvrir`). Créer le chantier l'écrit sur sa fiche, par la
  // porte du vide (`completerLaFiche`), comme « Enregistrer » sur la fiche.
  // **Reconnue en tapant, la même fiche** (sa capture du 29 décembre 2026,
  // « SARL leroy » reconnue sans « Entreprise ») : le client reconnu s'ouvre
  // comme « Nouveau devis » l'ouvre (`ficheAOuvrir`), et la création écrit la
  // pastille sur sa fiche.
  const civiliteEnBase = async (id: string, attendue: string) => {
    let lue: string | null = null;
    for (let i = 0; i < 40 && lue !== attendue; i++) {
      lue = (await pool.query<{ civilite: string | null }>("SELECT civilite FROM clients WHERE id = $1", [id])).rows[0]?.civilite ?? null;
      if (lue !== attendue) await page.waitForTimeout(250);
    }
    return lue;
  };
  const pastilleAllumee = async (cle: string) => {
    const pastille = page.locator(`[data-atlas="civilite-${cle}"]`);
    for (let i = 0; i < 20 && (await pastille.getAttribute("aria-pressed")) !== "true"; i++) await page.waitForTimeout(250);
    return (await pastille.getAttribute("aria-pressed")) === "true";
  };

  await cas("tapée, une société sans pastille reconnue allume « Entreprise », ouvre son SIRET, et créer l'écrit sur sa fiche", async () => {
    const nom = `SARL Leroy ${Date.now()}`;
    const id = await ficheEnBase(nom, null, { siret: "73282932000074" });
    await page.goto(`${BASE}/chantiers/nouveau`, { waitUntil: "networkidle" });
    await page.fill('input[placeholder="Bernard"]', nom);
    await page.locator('[data-atlas="client-reconnu"]').waitFor({ state: "visible", timeout: 15_000 });
    assert.ok(await pastilleAllumee("entreprise"), "« Entreprise » n'est pas allumée sur une SARL reconnue");
    assert.equal(await page.getByLabel("SIRET", { exact: true }).inputValue(), "73282932000074", "le SIRET de sa fiche n'est pas repris");
    await page.locator('[data-atlas="action-ecrire"]').click();
    await page.waitForURL((u) => !u.pathname.startsWith("/chantiers/nouveau"), { timeout: 30_000 });
    assert.equal(await civiliteEnBase(id, "entreprise"), "entreprise", "la création n'a pas écrit la pastille sur sa fiche");
  });

  // **Le vide se juge à l'écran** (sa règle du 29 décembre 2026, « si il écrit
  // sarl ») : « SARL » tapée allume « Entreprise », et la fiche reconnue,
  // enregistrée en « Mr » comme la sienne l'était, ne la remplace pas.
  await cas("tapée, une SARL enregistrée en « Mr » reste sur « Entreprise », et « Mr » touché la remet", async () => {
    const nom = `SARL Leroy ${Date.now()}`;
    await ficheEnBase(nom, "mr", { siret: null });
    await page.goto(`${BASE}/chantiers/nouveau`, { waitUntil: "networkidle" });
    await page.fill('input[placeholder="Bernard"]', nom);
    await page.locator('[data-atlas="client-reconnu"]').waitFor({ state: "visible", timeout: 15_000 });
    await page.waitForTimeout(500);
    assert.equal(await page.locator('[data-atlas="civilite-mr"]').getAttribute("aria-pressed"), "false", "la fiche reconnue a remis « Mr »");
    assert.ok(await pastilleAllumee("entreprise"), "« Entreprise » n'est pas allumée");
    await page.locator('[data-atlas="civilite-mr"]').click();
    assert.ok(await pastilleAllumee("mr"), "« Mr » touché ne prend pas");
  });

  await cas("tapée, une mairie sans pastille reconnue allume « Public »", async () => {
    const nom = `Mairie de Rezé ${Date.now()}`;
    await ficheEnBase(nom, null, { siret: null });
    await page.goto(`${BASE}/chantiers/nouveau`, { waitUntil: "networkidle" });
    await page.fill('input[placeholder="Bernard"]', nom);
    await page.locator('[data-atlas="client-reconnu"]').waitFor({ state: "visible", timeout: 15_000 });
    assert.ok(await pastilleAllumee("public"), "« Public » n'est pas allumée sur une mairie reconnue");
  });

  await cas("proposé, un « M. » écrit dans le nom allume « Mr », et la case garde le nom seul", async () => {
    const suffixe = String(Date.now()).slice(-6);
    await ficheEnBase(`M. Lefort ${suffixe}`, null, { siret: null });
    await page.goto(`${BASE}/chantiers/nouveau`, { waitUntil: "networkidle" });
    await page.fill('input[placeholder="Bernard"]', `Lefort ${suffixe.slice(0, -1)}`);
    const propose = page.locator('[data-atlas="client-propose"]', { hasText: suffixe });
    await propose.waitFor({ state: "visible", timeout: 15_000 });
    await propose.click();
    assert.ok(await pastilleAllumee("mr"), "« Mr » n'est pas allumée");
    assert.equal(await page.inputValue('input[placeholder="Bernard"]'), `Lefort ${suffixe}`, "la case du nom garde la civilité");
  });

  await cas("« Nouveau devis » d'une société sans pastille allume « Entreprise », et créer l'écrit sur sa fiche", async () => {
    const id = await ficheEnBase(`SARL Les Tilleuls ${Date.now()}`, null, { siret: "73282932000074", numeroTva: "FR44732829320" });
    await page.goto(`${BASE}/chantiers/nouveau?client=${id}`, { waitUntil: "networkidle" });
    assert.equal(await page.locator('[data-atlas="civilite-entreprise"]').getAttribute("aria-pressed"), "true", "« Entreprise » n'est pas allumée");
    assert.equal(await page.getByLabel("SIRET", { exact: true }).inputValue(), "73282932000074");
    await page.locator('[data-atlas="action-ecrire"]').click();
    await page.waitForURL((u) => !u.pathname.startsWith("/chantiers/nouveau"), { timeout: 30_000 });
    let lue: string | null = null;
    for (let i = 0; i < 40 && lue !== "entreprise"; i++) {
      lue = (await pool.query<{ civilite: string | null }>("SELECT civilite FROM clients WHERE id = $1", [id])).rows[0]?.civilite ?? null;
      if (lue !== "entreprise") await page.waitForTimeout(250);
    }
    assert.equal(lue, "entreprise", "la création n'a pas écrit la pastille sur sa fiche");
  });

  await cas("« Nouveau devis » d'un « M. » écrit dans le nom allume « Mr », et la case garde le nom seul", async () => {
    const suffixe = String(Date.now()).slice(-6);
    const id = await ficheEnBase(`M. Lefort ${suffixe}`, null, { siret: null });
    await page.goto(`${BASE}/chantiers/nouveau?client=${id}`, { waitUntil: "networkidle" });
    assert.equal(await page.locator('[data-atlas="civilite-mr"]').getAttribute("aria-pressed"), "true", "« Mr » n'est pas allumée");
    assert.equal(await page.inputValue('input[placeholder="Bernard"]'), `Lefort ${suffixe}`, "la case du nom garde la civilité");
  });

  // **Sur sa fiche aussi, ce que le nom dit s'allume pendant qu'il tape** (sa
  // règle du 29 décembre 2026), et Mme touchée reste.
  await cas("sur sa fiche, écrire « SARL » allume « Entreprise », et « Mme » touchée s'enregistre", async () => {
    const id = await ficheEnBase(`Petit ${Date.now()}`, null, { siret: null });
    await page.goto(`${BASE}/clients/${id}/coordonnees`, { waitUntil: "networkidle" });
    await page.getByLabel("Nom du client", { exact: true }).fill(`SARL Petit ${Date.now()}`);
    assert.ok(await pastilleAllumee("entreprise"), "« Entreprise » ne s'allume pas sur « SARL »");
    await page.locator('[data-atlas="civilite-mme"]').click();
    assert.ok(await pastilleAllumee("mme"), "« Mme » touchée ne prend pas");
    await page.getByRole("button", { name: /Enregistrer/ }).click();
    // Ouverte par son adresse, la fiche rend la main à l'écran d'avant.
    await page.waitForURL((u) => !u.pathname.endsWith("/coordonnees"), { timeout: 30_000 });
    assert.equal(await civiliteEnBase(id, "mme"), "mme", "« Mme » touchée n'est pas enregistrée");
  });

  await contexte.close();
  await navigateur.close();
  await pool.end();

  console.log(`\n${echecs === 0 ? "✅" : "❌"} Repartir d'un client — ${echecs} échec(s).`);
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end().catch(() => {});
  process.exit(1);
});
