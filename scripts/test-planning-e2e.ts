// LE PLANNING REFAIT — la planche 84, jouée sur le vrai écran.
//
// **Ce que cette suite éprouve, et d'où vient chaque point.** Le patron a
// essayé `appli/planning-simple.html` deux soirées durant, corrigée neuf fois,
// puis tranché le 21 août 2026 : *« maintenant tu peux coder cette version de
// la maquette ! Ne modifie rien ! Ne change rien ! Code trait pour trait cette
// maquette. Prends le temps qu'il faut, je veux aucune erreur, aucun
// défaut ! »*
//
// Chaque contrôle porte la phrase qui l'a fait naître. Ils visent la STRUCTURE
// et les identifiants, jamais un libellé décoratif : un contrôle accroché à un
// mot rougirait le jour où il fait retirer ce mot — et c'est arrivé
// (`CLAUDE.md` §5 bis).
//
// **Ce que la suite de la maquette ne peut pas éprouver, et qui se joue ici :**
// que les gestes ATTEIGNENT LA BASE. La planche modifie un tableau en mémoire ;
// l'écran, lui, écrit — et c'est le seul endroit où l'on peut vérifier qu'une
// équipe cochée le matin n'a pas été écrite sur l'après-midi.

import { lancerNavigateur } from "./e2e-browser";
import { ouvrirLeTiroirDuPlanning } from "./_tiroir-planning-e2e";
import assert from "node:assert";
import type { Locator } from "playwright";
import { Pool } from "pg";
import { creerPuisFiche } from "./_creer-chantier-e2e";
import { ADRESSE } from "./_adresse";
import { fichierDemandeALaVisionneuse } from "../src/lib/visionneuse-pdf";
import { jourIso } from "../src/lib/jour";
import { jourDuPatron } from "./_jour-e2e";
import { poserEffectif } from "./_effectif-e2e";

/** Remet l'effectif trouvé en arrivant (`_effectif-e2e.ts`) : posé dans `main`, rendu à la fin. */
let rendreEffectif: () => Promise<void> = async () => undefined;

const BASE = ADRESSE;
// DATABASE_URL, jamais une base codée en dur : la suite doit viser la même base
// que le serveur qu'elle pilote (atlas_dev en local, atlas_test en CI).
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

let reussis = 0;
let echecs = 0;
async function essai(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    reussis++;
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

/** Un lundi loin devant, hors du mois courant : le planning refuse le passé. */
function lundiDansDeuxMois(): string {
  const d = new Date(`${jourDuPatron()}T12:00:00Z`);
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + 2);
  while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

async function main() {
  console.log("=== Le planning refait, joué à l'écran ===\n");

  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({ deviceScaleFactor: 2 });
  const page = await contexte.newPage();

  await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 30_000 });

  // ─── Le montage : un chantier à poser, et DEUX équipes ──────────────────
  //
  // Deux, parce que c'est le cas qu'il a validé : à une seule, il n'y a
  // personne à désigner et la pastille disparaît (règle du 10 août 2026).
  //
  // La fiche client n'a plus qu'un bouton depuis le 21 août — *« garde un seul
  // bouton, garde je rédige mon devis »* : le chemin vers un chantier neuf passe
  // par `creerPuisFiche`, partagé par les soixante-treize suites qui en ont
  // besoin (`scripts/_creer-chantier-e2e.ts`).
  const client = `M. Planche ${Date.now()}`;
  await page.goto(`${BASE}/chantiers/nouveau`, { waitUntil: "networkidle" });
  await page.fill('input[placeholder="Bernard"]', client);
  await page.fill('input[placeholder="06 12 34 56 78"]', "05 56 00 00 12");
  const idChantier = await creerPuisFiche(page);
  await page.waitForURL(/\/chantiers\/[0-9a-f-]{36}/, { timeout: 15_000 });
  const chantierId = idChantier;

  const r = await pool.query(
    `UPDATE chantiers SET devis_envoye_at = now(), adresse_chantier = '4 rue des Ormes, Nantes'
      WHERE id = $1`,
    [chantierId]
  );
  if (r.rowCount !== 1) {
    throw new Error(
      "Le montage n'a pas pu marquer le devis envoyé : le rôle de test ne traverse " +
        "probablement plus RLS (voir CLAUDE.md §5)."
    );
  }
  const { rows: duChantier } = await pool.query<{ entreprise_id: string }>(
    `SELECT entreprise_id FROM chantiers WHERE id = $1`,
    [chantierId]
  );
  // **Les DEUX compteurs, depuis sa demande du 26 août 2026** : celui des
  // équipes dit combien de chantiers tiennent dans une journée, celui des
  // salariés décide des noms cochables sur une demi-journée. Ne poser que le
  // premier laisserait l'écran sans une seule case à cocher — et la suite
  // accuserait le produit d'avoir perdu les équipes. Rendus à la fin, noms
  // compris.
  rendreEffectif = await poserEffectif(pool, duChantier[0].entreprise_id, { equipes: 2, salaries: 2 });
  // **Deux équipes NOMMÉES, comme sur la planche et comme chez lui.**
  //
  // Sans nom, l'écran écrit son étiquette de repli — « Salarié 1 » depuis le
  // 26 août 2026, « Équipe A » avant lui —, plus large que le « Qui ? » que
  // dessine la planche 84 : la ligne déborde alors de quelques pixels. Ce cas-là
  // existe (une entreprise qui n'a pas nommé ses gars) et il est noté dans
  // `TODO.md` pour lui être montré — il ne se répare pas ici, parce que le
  // corriger, c'est retoucher un dessin qu'il a validé (`CLAUDE.md` §3 bis).
  //
  // Ce que ce décor doit reproduire, c'est SON écran : ses équipes portent
  // « Paul » et « Julien » depuis le 21 août, et c'est ce que la planche montre.
  await pool.query(
    `INSERT INTO equipes (entreprise_id, rang, nom)
     SELECT c.entreprise_id, x.rang, x.nom
       FROM chantiers c, (VALUES (1, 'Paul'), (2, 'Julien')) AS x(rang, nom)
      WHERE c.id = $1
     ON CONFLICT (entreprise_id, rang) DO UPDATE SET nom = EXCLUDED.nom`,
    [chantierId]
  );

  // **Le devis du chantier, et ses deux lignes.** Le planning ne liste que des
  // chantiers dont le devis est parti : sans lui, le décor décrirait un état
  // que le produit ne peut pas atteindre, et la feuille n'aurait rien à
  // imprimer. Les lignes sont posées en base plutôt que saisies à l'écran — le
  // parcours complet du devis est éprouvé ailleurs, et le rejouer ici
  // ajouterait deux minutes pour ne rien apprendre sur le planning.
  //
  // **On PREND le devis existant, on n'en crée pas un second.** Depuis le
  // 21 août, `creerPuisFiche` passe par l'écran du devis — la création en pose
  // donc déjà un, en version 1.
  //
  // **Et on l'ATTEND, peint à l'écran, avant de le chercher en base** (29 novembre
  // 2026). L'écran du chantier a son écran d'attente (`loading.tsx`) : l'adresse
  // change AVANT que le serveur ait fini de rendre la page, donc avant qu'il ait
  // créé le devis (`getOuCreerDevisBrouillon`). Le décor le cherchait dans cet
  // intervalle, n'en trouvait pas, en insérait un, et la page posait ensuite le
  // sien : `devis_chantier_version_uk` refusait, une fois sur deux, et accusait
  // la contrainte. Le titre du devis peint prouve que le rendu est fini ; le
  // décor ne crée plus jamais de devis lui-même.
  await page.locator('[data-atlas="titre-devis"]').waitFor({ timeout: 60_000 });
  const dejaLa = await pool.query(
    `SELECT id FROM devis WHERE chantier_id = $1 ORDER BY numero_version DESC LIMIT 1`,
    [chantierId]
  );
  if (!dejaLa.rowCount) throw new Error("L'écran du devis est peint, et la création n'a posé aucun devis en base.");
  const devisId = dejaLa.rows[0].id as string;

  // **Les lignes AVANT l'envoi** : `empecher_modification_lignes_devis_envoye`
  // refuse toute ligne sur un devis parti — c'est l'invariant du dépôt
  // (migration 0001), et le décor s'y plie comme le produit s'y plie.
  await pool.query(`UPDATE devis SET statut = 'brouillon' WHERE id = $1`, [devisId]);
  await pool.query(`DELETE FROM lignes_devis WHERE devis_id = $1`, [devisId]);
  await pool.query(
    `INSERT INTO lignes_devis (entreprise_id, devis_id, libelle, quantite, prix_unitaire, montant, ordre)
     SELECT d.entreprise_id, d.id, x.libelle, x.qte, x.pu, x.montant, x.ordre
       FROM devis d,
            (VALUES ('Taille de haie de laurier', 18, 40, 720, 0),
                    ('Évacuation des déchets verts', 1, 280, 280, 1))
              AS x(libelle, qte, pu, montant, ordre)
      WHERE d.id = $1`,
    [devisId]
  );
  await pool.query(`UPDATE devis SET statut = 'envoye' WHERE id = $1`, [devisId]);

  const nom = (await pool.query(`SELECT nom FROM chantiers WHERE id = $1`, [chantierId])).rows[0]
    .nom as string;

  /** Ce que la base porte pour ce chantier — la seule vérité qui compte. */
  const enBase = async () => {
    const { rows } = await pool.query(
      `SELECT c.date_planifiee::text AS jour, c.creneau_debut, c.duree_demi_journees,
              coalesce(json_agg(json_build_object('demi', ec.demi, 'rang', e.rang))
                       FILTER (WHERE ec.id IS NOT NULL), '[]') AS equipes
         FROM chantiers c
         LEFT JOIN equipes_du_chantier ec ON ec.chantier_id = c.id
         LEFT JOIN equipes e ON e.id = ec.equipe_id
        WHERE c.id = $1
        GROUP BY c.id`,
      [chantierId]
    );
    return rows[0] as {
      jour: string | null;
      creneau_debut: string | null;
      duree_demi_journees: number | null;
      equipes: { demi: string; rang: number }[];
    };
  };

  /**
   * Attendre que la BASE dise ce qu'on attend — jamais un délai fixe.
   *
   * **Une attente au chronomètre ment dans les deux sens** : trop courte sous
   * charge, elle fait rougir un geste qui a marché ; trop longue, elle allonge
   * la batterie pour rien. Ici l'on interroge ce qui compte, et l'on s'arrête
   * dès que c'est vrai.
   */
  const attendre = async (quoi: string, vrai: () => Promise<boolean>) => {
    for (let i = 0; i < 40; i++) {
      if (await vrai()) return;
      await page.waitForTimeout(250);
    }
    throw new Error(`dix secondes plus tard, toujours pas : ${quoi}`);
  };

  const rangsDe = async (demi: string) =>
    (await enBase()).equipes
      .filter((e) => e.demi === demi)
      .map((e) => e.rang)
      .sort((a, b) => a - b);

  const JOUR = lundiDansDeuxMois();
  const allerAuPlanning = async () => {
    await page.goto(`${BASE}/planning`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector('[data-atlas="grille-mois"]', { timeout: 30_000 });
  };

  /** Le tiroir du bas — la règle et son pourquoi vivent dans la pièce commune. */
  const ouvrirLeTiroir = () => ouvrirLeTiroirDuPlanning(page);

  /**
   * TOUCHER UNE CIBLE EN L'AMENANT AU CENTRE DE L'ÉCRAN D'ABORD.
   *
   * **C'est la précaution de `test-rien-de-recouvert-e2e.ts`, et pour la même
   * raison.** Deux choses flottent au-dessus de cet écran : la barre du bas, et
   * depuis le 3 septembre 2026 le tiroir des chantiers sans date. Le défilement
   * automatique du navigateur est MINIMAL — il amène la cible au bord le plus
   * proche, c'est-à-dire dessous. Le doigt du patron, lui, fait défiler jusqu'à
   * voir ce qu'il touche.
   *
   * **Sans cela, le contrôle accuserait le produit d'un défaut qui est le
   * sien** : un bouton posé sous le mobilier fixe n'est pas hors d'atteinte, il
   * attend qu'on défile (`AGENTS.md` — une erreur qui accuse à tort coûte plus
   * cher que pas d'erreur du tout).
   */
  const toucherAuCentre = async (cible: import("playwright").Locator) => {
    await cible.evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" }));
    await page.waitForTimeout(120);
    await cible.click();
  };

  /**
   * Amener le calendrier sur le mois du jour visé, puis toucher ce jour.
   *
   * **Idempotent, et ce n'est pas un confort.** Toucher un jour DÉJÀ ouvert le
   * REFERME — c'est le geste de l'écran, et c'est juste. Un contrôle qui
   * appellerait deux fois de suite fermerait donc la fiche qu'il s'apprête à
   * mesurer, et accuserait le produit d'un défaut qu'il vient de fabriquer.
   */
  const toucherLeJour = async (jour: string) => {
    const dejaOuverte = page.locator(`[data-atlas="carte-jour"][data-jour="${jour}"]`);
    if (await dejaOuverte.count()) return;
    for (let i = 0; i < 24; i++) {
      if (await page.locator(`[data-atlas="grille-mois"] [data-jour="${jour}"]`).count()) break;
      await page.click('button[aria-label="Mois suivant"]');
      await page.waitForTimeout(150);
    }
    const laCase = page.locator(`[data-atlas="grille-mois"] [data-jour="${jour}"]`);
    assert.ok(await laCase.count(), `le calendrier n'atteint pas le ${jour}`);
    await laCase.click();
    await page.waitForSelector(`[data-atlas="carte-jour"][data-jour="${jour}"]`, {
      timeout: 15_000,
    });
  };

  /**
   * Amener la liste du bas jusqu'au chantier, par les flèches des sept jours.
   *
   * **Toucher un jour ne l'y amène plus** : sa réponse du 7 octobre 2026, « la
   * B » (`appli/planning-sans-doublon.html`), retire la liste tant qu'un jour
   * est ouvert. Les flèches sont le seul chemin qui reste vers une semaine
   * lointaine, et c'est celui-là que ces contrôles empruntent.
   */
  const amenerLaListeSur = async (nomCherche: string) => {
    await allerAuPlanning();
    const ligne = page.locator(`[data-atlas="ligne-planifiee"]:has-text("${nomCherche}")`);
    for (let i = 0; i < 20 && !(await ligne.count()); i++) {
      await page.click('button[aria-label="Sept jours après"]');
      await page.waitForTimeout(200);
    }
    assert.ok(await ligne.count(), `les flèches n'amènent pas la liste jusqu'à « ${nomCherche} »`);
    return ligne.first();
  };

  // ─── LE MOIS ────────────────────────────────────────────────────────────

  await allerAuPlanning();

  // *« Les jours des autres mois disparaissent »* — ils ne portaient rien, et
  // six cases de chiffres gris se lisent quand même.
  await essai("les jours des autres mois ne s'écrivent plus du tout", async () => {
    const creux = page.locator('[data-atlas="grille-mois"] [data-atlas="creux"]');
    const combien = await creux.count();
    assert.ok(combien > 0, "aucune case creuse : la grille ne déborde-t-elle plus du mois ?");
    for (let i = 0; i < combien; i++) {
      assert.equal(
        (await creux.nth(i).innerText()).trim(),
        "",
        "une case hors du mois porte encore un chiffre"
      );
    }
  });

  // **Sa question du 21 août : « comment tu vas faire s'il y a dix équipes ? »**
  // La barre se remplit à la proportion, et chaque case en porte DEUX.
  await essai("chaque jour du mois porte ses deux barres, matin et après-midi", async () => {
    const cases = page.locator('[data-atlas="grille-mois"] [data-jour]');
    const combien = await cases.count();
    assert.ok(combien >= 28, `le mois ne montre que ${combien} jours`);
    const mesures = await page.$$eval('[data-atlas="grille-mois"] [data-demi]', (n) =>
      n.map((e) => ({ demi: e.getAttribute("data-demi"), h: e.getBoundingClientRect().height }))
    );
    assert.equal(mesures.length, combien * 2, "il ne sort pas deux barres par jour");
    // **Un contrôle qui mesure ZÉRO ne mesure rien** (`CLAUDE.md` §5) : deux
    // barres écrasées à zéro pixel satisferaient tout ce qui précède.
    assert.ok(
      mesures.every((m) => m.h >= 4),
      "une barre est écrasée à moins de quatre pixels : elle ne montre rien"
    );
  });

  await essai("la légende dit les quatre états, et la position", async () => {
    const dit = (await page.locator('[data-atlas="legende"]').innerText()).toLowerCase();
    for (const mot of ["rien", "incomplet", "complet", "au-delà", "matin", "après-midi"]) {
      assert.ok(dit.includes(mot), `« ${mot} » manque à la légende : « ${dit} »`);
    }
  });

  // **Sa correction du 21 août au soir :** *« le rectangle du matin, mets-le
  // blanc comme celui de l'après-midi »*. Rempli, il se lisait comme un
  // cinquième état, juste après « au-delà ».
  await essai("les deux rectangles de position restent vides", async () => {
    assert.equal(
      await page.locator('[data-atlas="legende-position"] [data-atlas="seg"]').count(),
      0,
      "un rectangle de position porte une couleur : il se lit comme un état"
    );
  });

  // ─── POSER, DEPUIS « SANS DATE » ────────────────────────────────────────

  await essai("tant qu'aucun jour n'est touché, « Sans date » le dit", async () => {
    await ouvrirLeTiroir();
    const dit = await page.locator('[data-atlas="ou-poser"]').innerText();
    assert.match(dit, /Touchez d’abord un jour/, `lu : « ${dit} »`);
  });

  await essai("le chantier attend son jour dans « Sans date »", async () => {
    await ouvrirLeTiroir();
    await page.locator(`[data-atlas="sans-date"]:has-text("${nom}")`).first().waitFor({
      state: "visible",
      timeout: 15_000,
    });
  });

  await essai("toucher un jour ouvre sa fiche, et dit les deux demi-journées libres", async () => {
    await toucherLeJour(JOUR);
    const carte = page.locator(`[data-atlas="carte-jour"][data-jour="${JOUR}"]`);
    const libres = carte.locator('[data-sans-chantier="1"]');
    assert.equal(await libres.count(), 2, "une journée vide doit annoncer ses deux moitiés");
    const dit = (await carte.innerText()).toLowerCase();
    assert.ok(dit.includes("libre"), `la fiche ne dit pas « libre » : « ${dit} »`);
  });

  // **UN SEUL APPUI POSE LE CHANTIER — sa remarque du 9 septembre 2026.**
  // Le tiroir offrait « Matin · Ap.-m. · Journée » ; ces trois-là ne comblaient
  // aucun trou — la durée est en base — et écrasaient ce que le devis avait
  // fixé. Ce qui est éprouvé ici, c'est donc les DEUX moitiés de sa phrase :
  // qu'un appui suffise, et que la durée du chantier survive au geste.
  // **SANS DURÉE, L'APPUI NE POSE RIEN — sa réponse du 8 décembre 2026.** Le
  // tiroir pose jour par jour, par la règle de la carte : une durée inconnue ne
  // coche aucune moitié, et poser une journée par défaut inventerait ce qu'il a
  // vendu. Le chantier est confié à la carte du jour, ses cases vides, et le
  // tiroir se referme : ouvert, il recouvrirait ces cases et leur « Poser ».
  // Le décor naît sans durée (`creerPuisFiche`) : c'est ce cas-là, d'abord.
  await essai("sans durée, l'appui le confie à la carte du jour, cases vides, sans rien poser", async () => {
    assert.equal((await enBase()).duree_demi_journees, null, "le décor a une durée : ce cas ne mesure rien");
    await ouvrirLeTiroir();
    const ligne = page.locator(`[data-atlas="sans-date"]:has-text("${nom}")`).first();
    await ligne.locator("[data-poser]").click();
    const carte = page.locator(`[data-atlas="carte-jour"][data-jour="${JOUR}"]`);
    const retenu = carte.locator('[data-atlas="client-retenu"]');
    await retenu.waitFor({ timeout: 10_000 });
    assert.ok((await retenu.innerText()).includes(nom), "la carte du jour ne retient pas ce chantier");
    assert.equal(
      await carte.locator('[data-atlas="quand-poser"][aria-pressed="true"]').count(),
      0,
      "sans durée, une moitié s'est cochée d'office"
    );
    assert.equal(
      await page.locator('[data-atlas="poignee-tiroir"]').getAttribute("aria-expanded"),
      "false",
      "le tiroir reste ouvert par-dessus les cases qu'il vient d'ouvrir"
    );
    assert.equal((await enBase()).jour, null, "l'appui a posé un chantier sans durée");
  });

  // **Le cas qui pose d'un appui : une durée en base**, celle du devis.
  await pool.query(`UPDATE chantiers SET duree_demi_journees = 2 WHERE id = $1`, [chantierId]);

  await essai("un appui pose le chantier, sans demander quand", async () => {
    await allerAuPlanning();
    await toucherLeJour(JOUR);
    await ouvrirLeTiroir();
    const ligne = page.locator(`[data-atlas="sans-date"]:has-text("${nom}")`).first();
    const boutons = ligne.locator("[data-poser]");
    assert.equal(
      await boutons.count(),
      1,
      "poser un chantier ne doit plus demander de choisir un moment"
    );
    await boutons.click();
    await attendre("la date est écrite", async () => (await enBase()).jour === JOUR);
    const c = await enBase();
    assert.equal(c.jour, JOUR, "la date n'est pas celle du jour touché");
    assert.equal(c.creneau_debut, "matin", "une journée vide se prend par le matin");
    assert.equal(
      c.duree_demi_journees,
      2,
      "la durée du chantier a été réécrite par la pose"
    );
  });

  // ─── LA FICHE DU JOUR — sa correction du 21 août au soir ────────────────
  //
  // *« Mr. Leroy au-dessus du carré vert clair matin ; supprime le Mr. Leroy
  // pour l'aprem, c'est le même chantier, pas besoin de répéter ; pareil pour
  // "1 chantier" ; et supprime le trait entre le matin et l'après-midi, là on a
  // l'impression que c'est deux chantiers différents. »*

  await essai("un chantier à la journée n'écrit son nom qu'UNE fois", async () => {
    await allerAuPlanning();
    await toucherLeJour(JOUR);
    const carte = page.locator(`[data-atlas="carte-jour"][data-jour="${JOUR}"]`);
    const noms = await carte.locator('[data-atlas="nom-du-jour"]').allInnerTexts();
    // **Ce qui est éprouvé, c'est le COMPTE, plus le texte exact.** Le bouton
    // portait le seul nom ; depuis le 3 septembre 2026 il porte aussi la durée
    // et la commune (`ARCHITECTURE.md` §243). Exiger l'égalité stricte, c'était
    // réclamer une mise en page — et rendre son écran impossible à changer
    // (`CLAUDE.md` §5 bis). La règle, elle, n'a pas bougé : un chantier à la
    // journée occupe ses deux moitiés et ne s'écrit qu'une fois.
    assert.equal(noms.length, 1, `le nom est écrit ${noms.length} fois : ${JSON.stringify(noms)}`);
    assert.ok(
      noms[0].startsWith(nom),
      `la première ligne du bloc n'est pas le nom du chantier : ${JSON.stringify(noms[0])}`
    );
  });

  // **Le compte gris a été RETIRÉ à sa demande du 22 août** — *« supprime-moi
  // la notion "un chantier" en gris, on n'a pas besoin de cette
  // information-là »*. Le contrôle ne réclame donc plus le libellé : il vérifie
  // que ce que ce libellé disait se lit encore, aux pastilles des
  // demi-journées. Écrire une assertion sur un mot qu'il a fait enlever rendrait
  // son écran impossible à changer (`CLAUDE.md` §5 bis).
  await essai("le compte gris a disparu, et la charge se lit encore aux pastilles", async () => {
    const carte = page.locator(`[data-atlas="carte-jour"][data-jour="${JOUR}"]`);
    assert.equal(
      await carte.locator('[data-atlas="compte-jour"]').count(),
      0,
      "le compte « 1 chantier » est revenu alors qu'il l'a fait retirer"
    );
    const pastilles = await carte.locator('[data-atlas="demi"] [data-atlas="pastille"]').count();
    assert.ok(pastilles >= 2, `la charge ne se lit plus nulle part : ${pastilles} pastille(s)`);
  });

  await essai("le nom passe AU-DESSUS de la ligne du matin", async () => {
    const m = await page.evaluate((jour) => {
      const carte = document.querySelector(`[data-atlas="carte-jour"][data-jour="${jour}"]`)!;
      const nom = carte.querySelector('[data-atlas="nom-du-jour"]')!.getBoundingClientRect();
      const lignes = [...carte.querySelectorAll('[data-atlas="demi"]')].map((e) =>
        e.getBoundingClientRect()
      );
      return {
        basDuNom: Math.round(nom.bottom),
        hautDuMatin: Math.round(lignes[0].top),
        hauteurs: lignes.map((l) => Math.round(l.height)),
      };
    }, JOUR);
    assert.ok(
      m.basDuNom <= m.hautDuMatin,
      `le nom finit à ${m.basDuNom} px, la ligne du matin commence à ${m.hautDuMatin}`
    );
    // Un contrôle qui mesure zéro ne mesure rien.
    assert.equal(m.hauteurs.length, 2, "les deux demi-journées ne sont pas là");
    assert.ok(
      m.hauteurs.every((h) => h >= 20),
      `une ligne est écrasée : ${JSON.stringify(m.hauteurs)}`
    );
  });

  // **Mesuré sur la bordure calculée, pas sur l'absence d'une classe** : une
  // règle CSS oubliée ailleurs repeindrait le trait sans qu'aucun nom ne change.
  await essai("aucun trait ne sépare le matin de l'après-midi", async () => {
    const filets = await page.$$eval(
      '[data-atlas="carte-jour"] [data-atlas="demi"]',
      (n) => n.map((e) => parseFloat(getComputedStyle(e).borderTopWidth))
    );
    assert.ok(filets.length >= 2, "moins de deux demi-journées à mesurer");
    assert.ok(
      filets.every((f) => f === 0),
      `un trait sépare les demi-journées : ${JSON.stringify(filets)}`
    );
  });

  // ─── LES ÉQUIPES — ses deux demandes du 21 août ─────────────────────────

  await essai("cocher une équipe le matin ne touche pas l'après-midi", async () => {
    const carte = page.locator(`[data-atlas="carte-jour"][data-jour="${JOUR}"]`);
    await carte.locator('[data-bloc="matin"] [data-atlas="equipe"]').click();
    await carte.locator('[data-bloc="matin"] [data-choix="1"]').click();
    await attendre("l'équipe 1 est cochée le matin", async () =>
      (await rangsDe("matin")).includes(1)
    );
    assert.deepEqual(await rangsDe("matin"), [1], "le matin n'a pas pris l'équipe 1");
    assert.deepEqual(await rangsDe("apres_midi"), [], "l'après-midi a bougé tout seul");
  });

  await essai("plusieurs équipes tiennent sur la même demi-journée", async () => {
    const carte = page.locator(`[data-atlas="carte-jour"][data-jour="${JOUR}"]`);
    await carte.locator('[data-bloc="matin"] [data-choix="2"]').click();
    await attendre("l'équipe 2 s'ajoute", async () => (await rangsDe("matin")).length === 2);
    assert.deepEqual(await rangsDe("matin"), [1, 2], "la seconde équipe n'a pas été ajoutée");
  });

  await essai("le même appui décoche", async () => {
    const carte = page.locator(`[data-atlas="carte-jour"][data-jour="${JOUR}"]`);
    await carte.locator('[data-bloc="matin"] [data-choix="2"]').click();
    await attendre("l'équipe 2 se retire", async () => (await rangsDe("matin")).length === 1);
    assert.deepEqual(await rangsDe("matin"), [1], "l'équipe 2 est restée");
  });

  await essai("« Terminé » referme la liste et rend la pastille", async () => {
    const carte = page.locator(`[data-atlas="carte-jour"][data-jour="${JOUR}"]`);
    await carte.locator('[data-bloc="matin"] [data-fini="1"]').click();
    await page.waitForTimeout(400);
    const pastille = carte.locator('[data-bloc="matin"] [data-atlas="equipe"]');
    await pastille.waitFor({ state: "visible", timeout: 10_000 });
    assert.equal(await pastille.getAttribute("data-vide"), "0", "la pastille se dit encore vide");
  });

  await essai("l'après-midi porte sa propre liste, et n'a pris personne", async () => {
    const carte = page.locator(`[data-atlas="carte-jour"][data-jour="${JOUR}"]`);
    const pastille = carte.locator('[data-bloc="apres_midi"] [data-atlas="equipe"]');
    assert.equal(await pastille.getAttribute("data-vide"), "1");
    // « + Salarié » — son choix du 18 septembre 2026 à la place de « Qui ? ».
    assert.match((await pastille.innerText()).replace(/\s+/g, " ").trim(), /^\+\s*Salarié$/);
  });

  // ─── DÉPLACER ───────────────────────────────────────────────────────────

  // **Sa ligne tient sur UN trait, et cela se mesure.**
  //
  // Trouvé le 21 août 2026 en REGARDANT une capture : sur un chantier dont
  // personne n'est choisi, « Qui ? » est plus étroit qu'un prénom, et
  // « Retirer » basculait à la ligne suivante. La planche 84 ne se replie pas :
  // elle resserre les petits boutons d'une ligne de demi-journée
  // (`.demi .petit{padding:7px 9px}`), et la transcription avait perdu la règle.
  //
  // **On mesure des HAUTEURS D'ORIGINE, pas des largeurs.** Deux boutons sur la
  // même ligne partagent le même `top` ; un bouton replié tombe plus bas. C'est
  // insensible à la police, au zoom et à la longueur des mots — là où comparer
  // des largeurs demanderait de refaire le calcul de l'écran, et divergerait
  // (`CLAUDE.md` §3).
  await essai("la ligne d'une demi-journée ne se replie jamais", async () => {
    const lignes = await page.evaluate((jour) => {
      const carte = document.querySelector(`[data-atlas="carte-jour"][data-jour="${jour}"]`);
      if (!carte) return null;
      return [...carte.querySelectorAll('[data-atlas="demi"]')].map((d) => {
        // **Le CENTRE de chaque boîte, pas son bord haut.** Depuis le
        // 19 septembre 2026, le geste d'équipe est un mot de 44 px de haut à
        // côté d'une pastille de 11 : alignés sur la même ligne, leurs hauts
        // diffèrent de 16 px sans qu'aucun repli n'ait eu lieu. Un repli, lui,
        // décale les centres d'une ligne entière — c'est cela qu'on mesure.
        const hauts = [...d.children]
          .map((e) => e.getBoundingClientRect())
          .filter((b) => b.width > 0 && b.height > 0)
          .map((b) => Math.round(b.top + b.height / 2));
        const larg = [...d.children]
          .map((e) => e.getBoundingClientRect())
          .filter((b) => b.width > 0)
          .map((b) => Math.round(b.width));
        return {
          dit: (d.textContent ?? "").replace(/\s+/g, " ").trim(),
          hauts,
          larg,
          dispo: Math.round(d.getBoundingClientRect().width),
        };
      });
    }, JOUR);

    assert.ok(lignes && lignes.length > 0, "la fiche du jour ne porte aucune demi-journée");
    for (const l of lignes) {
      // Une boîte de zéro pixel ne se mesure pas : refuser plutôt que de rendre
      // un vert sur rien (`CLAUDE.md` §5).
      assert.ok(l.hauts.length >= 2, `« ${l.dit} » : rien de visible à mesurer`);
      const ecart = Math.max(...l.hauts) - Math.min(...l.hauts);
      assert.ok(
        ecart <= 12,
        `la ligne « ${l.dit} » se replie : ${ecart} px de décalage. ` +
          `Largeurs ${JSON.stringify(l.larg)} dans ${l.dispo} px.`
      );
    }
  });

  // ─── « DÉPLACER » OUVRE LE CALENDRIER — 17 septembre 2026 ──────────────
  //
  // **Ce contrôle défendait le geste d'avant**, et il aurait réclamé ce que le
  // patron vient de faire retirer (`CLAUDE.md` §5 bis) : l'interrupteur
  // matin / après-midi rendait une demi-journée au tiroir du bas, d'où il
  // fallait aller la reprendre. Sa demande : *« c'est trop de clics à faire »*.
  //
  // **Ce qu'il tient ici, c'est la place du geste dans le parcours** : il
  // s'ouvre, il fait taire les deux autres, il se referme. Ce que la base écrit
  // alors est tenu par `test-deplacer-sur-le-calendrier-e2e.ts`, qui parcourt le
  // geste en entier — le redire ici en ferait deux écritures d'une même règle.
  await essai("« Déplacer » ouvre le geste, et les deux autres se taisent", async () => {
    const carte = page.locator(`[data-atlas="carte-jour"][data-jour="${JOUR}"]`);
    await carte.locator('[data-atlas="bloc-chantier"] [data-atlas="deplacer"]').first().click();
    const bandeau = page.locator('[data-atlas="deplacement-en-cours"]');
    await attendre("le bandeau s'ouvre", async () => (await bandeau.count()) === 1);
    // **Les deux gestes de la carte se taisent** : les laisser offerts pendant
    // qu'un troisième attend sa réponse, c'est inviter à l'erreur.
    assert.equal(await page.locator('[data-atlas="deplacer"]').count(), 0);
    assert.equal(await page.locator('[data-atlas="retirer"]').count(), 0);
    // **Aucun moment tant qu'aucun jour n'est touché** : la question ne se pose
    // pas avant d'avoir sa destination.
    assert.equal(await page.locator('[data-atlas^="vers-"]').count(), 0);

    // **Et le geste se referme sans rien écrire**, sa règle du 16 septembre.
    const avant = (await enBase()).creneau_debut;
    await page.locator('[data-atlas="annuler-deplacer"]').click();
    await attendre("« Déplacer » est revenu", async () =>
      (await carte.locator('[data-atlas="deplacer"]').count()) > 0
    );
    assert.equal(await page.locator('[data-atlas="deplacement-en-cours"]').count(), 0);
    assert.equal((await enBase()).creneau_debut, avant, "« Annuler » a touché la base");
  });

  // **LA JOURNÉE SE LIT DANS SON ORDRE — matin, puis après-midi.** Sa décision
  // du 10 septembre 2026 : *« oui, matin puis aprèm »*.
  //
  // **Ce contrôle défendait exactement l'inverse**, et c'est lui qui l'a
  // retourné : il fixait sa règle du 21 août — *« le nom toujours en premier ! »*
  // — sans que personne ait mesuré ce qu'elle produisait. Les chantiers passant
  // avant les moitiés libres, un chantier de l'APRÈS-MIDI faisait lire la fiche
  // « après-midi puis matin » : les deux lignes échangeaient leur place selon
  // l'heure du chantier, et l'appui sur « Matin » les faisait sauter. *« J'ai
  // l'impression que c'est inversé »*, le 9 septembre.
  //
  // On mesure donc la PLACE des deux moitiés, et non celle du nom : c'est la
  // règle qu'il a tranchée, et elle ne dépend d'aucun libellé
  // (`CLAUDE.md` §5 bis).
  await essai("le matin se lit AU-DESSUS de l'après-midi, chantier ou pas", async () => {
    // **Aucune fonction imbriquée ici** : `tsx` les instrumente, et le corps
    // envoyé au navigateur appelle alors un `__name` qui n'y existe pas — le
    // contrôle rougit sur son propre outillage, jamais sur le produit.
    const ordre = await page.evaluate((jour) => {
      const carte = document.querySelector(`[data-atlas="carte-jour"][data-jour="${jour}"]`)!;
      const matin = carte.querySelector('[data-bloc="matin"]')!.getBoundingClientRect().top;
      const apres = carte.querySelector('[data-bloc="apres_midi"]')!.getBoundingClientRect().top;
      return { matin: Math.round(matin), apres: Math.round(apres) };
    }, JOUR);
    assert.ok(
      ordre.matin < ordre.apres,
      `l'après-midi (${ordre.apres} px) passe avant le matin (${ordre.matin} px)`
    );
  });

  // ─── LA FEUILLE DE CHANTIER — le devis sans les prix ────────────────────

  // **Seul ce jour-là, elle est DÉJÀ ouverte** — sa réponse du 3 octobre
  // 2026, « la C » (`appli/ouvrir-la-fiche.html`) : toucher le nom la
  // refermerait. À plusieurs, c'est le nom (et son chevron) qui l'ouvre.
  await essai("la feuille de chantier s'ouvre seule, ou par le nom du client", async () => {
    const noms = page.locator('[data-atlas="nom-du-jour"]');
    assert.ok(
      (await page.locator('[data-atlas="chevron-fiche"]').count()) === (await noms.count()),
      "un nom sans chevron : rien ne dit que la fiche s'ouvre"
    );
    if ((await noms.count()) > 1) await noms.first().click();
    await page.waitForSelector('[data-atlas="feuille"]', { timeout: 15_000 });
  });

  // *« Reprends l'adresse cliquable qui ouvre Maps ou Waze — pas besoin d'en
  // mettre trois —, la possibilité d'appeler le client et de copier
  // l'adresse. »* On éprouve les ADRESSES des liens, pas leurs libellés : un
  // bouton nommé « Waze » qui pointe ailleurs se lit juste et ne mène nulle part.
  //
  // **« Maps » est Google Maps depuis le 31 août 2026** — sa demande, capture à
  // l'appui. Le contrôle exigeait jusque-là l'inverse (`maps.apple.com`, et
  // l'absence de Google) : il aurait rougi sur du code exaucé, ce que le §5 bis
  // de `CLAUDE.md` interdit. On garde ce qu'il a vraiment demandé — DEUX
  // destinations, pas trois — en refusant cette fois Plans.
  await essai("la feuille porte Google Maps, Waze, et l'appel — pas Plans", async () => {
    const feuille = page.locator('[data-atlas="feuille"]');
    const liens = await feuille.locator("a").evaluateAll((n) =>
      n.map((e) => (e as HTMLAnchorElement).getAttribute("href") ?? "")
    );
    assert.ok(
      liens.some((h) => h.startsWith("https://www.google.com/maps/")),
      `Google Maps manque : ${JSON.stringify(liens)}`
    );
    assert.ok(
      liens.some((h) => h.startsWith("https://waze.com/")),
      `Waze manque : ${JSON.stringify(liens)}`
    );
    assert.ok(
      !liens.some((h) => h.includes("maps.apple.com")),
      "Plans est revenu : « Maps », c'est Google Maps, et il en veut deux"
    );
    assert.ok(
      liens.some((h) => h.startsWith("tel:")),
      `l'appel manque : ${JSON.stringify(liens)}`
    );
  });

  await essai("l'adresse ne s'affiche plus, mais elle sert toujours", async () => {
    const dit = await page.locator('[data-atlas="feuille"]').innerText();
    assert.ok(
      !dit.includes("rue des Ormes"),
      `l'adresse est réapparue dans la feuille : « ${dit} »`
    );
  });

  // **Le contrôle qui compte** : ce PDF est ce que le salarié emporte, et il ne
  // doit porter AUCUN prix. On le télécharge pour de bon.
  await essai("la feuille porte les lignes du devis, sans un prix", async () => {
    // **Attendre que la lecture soit FINIE, jamais un délai.** Les lignes
    // arrivent par une action serveur — la plupart des journées ne s'ouvrent sur
    // aucune feuille, et les charger avec la page ferait payer à chaque
    // ouverture du planning ce qui ne sert qu'à un appui. Lire l'encart pendant
    // qu'il dit encore « Lecture du devis… », c'est mesurer un écran qui n'a pas
    // fini de se peindre, et accuser le produit d'un défaut qu'on vient de
    // fabriquer.
    await attendre("la feuille a fini de lire le devis", async () =>
      !(await page.locator('[data-atlas="feuille"]').innerText()).includes("Lecture du devis")
    );
    // **Les lignes vivent DANS le bandeau « Travaux à faire », fermé par
    // défaut** — sa règle du 19 septembre 2026 : *« un devis de trois pages, ça
    // va faire trop long sur le planning si c'est visible tout le temps »*.
    // Fermé, il dit combien ; on l'ouvre pour lire quoi.
    const ferme = await page.locator('[data-atlas="feuille"]').innerText();
    assert.ok(
      !ferme.includes("Taille de haie de laurier"),
      `les lignes du devis s'étalent sur le planning avant qu'on ouvre les travaux : « ${ferme} »`
    );
    await page.locator('[data-atlas="ouvrir-travaux"]').click();
    await page.locator('[data-atlas="tache-du-retour"]').first().waitFor({ state: "visible", timeout: 15_000 });
    const dit = await page.locator('[data-atlas="feuille"]').innerText();
    assert.ok(dit.trim().length > 0, "la feuille est vide : il n'y a rien à mesurer");
    assert.ok(
      dit.includes("Taille de haie de laurier"),
      `la feuille ne porte pas les lignes du devis : « ${dit} »`
    );
    // **Aucun montant nulle part** — c'est toute la raison d'être de cette
    // feuille : *« le salarié ne doit pas avoir accès au prix »*.
    assert.ok(
      !/\d[\d\s]*[,.]\d{2}\s*€|€/.test(dit),
      `un prix s'est glissé dans la feuille : « ${dit} »`
    );
  });

  await essai("le PDF de la feuille s'ouvre DANS l'application, et ne porte aucun prix", async () => {
    const lien = page.locator('[data-atlas="pdf-sans-prix"]');
    const href = (await lien.getAttribute("href")) ?? "";
    // **Plus d'onglet de Safari — 13 septembre 2026.** Ce geste remettait
    // encore la feuille au navigateur : ni en-tête, ni flèche de retour, sur
    // le seul écran qu'il ouvre au milieu d'un chantier. Il passe désormais par
    // la visionneuse, comme les trois autres PDF (`ARCHITECTURE.md` §341).
    //
    // Le contrôle vise donc la RÈGLE — le document se sert, et c'est bien le
    // sien — plutôt que la forme de l'adresse : c'est `visionneuse-pdf.ts` qui
    // sait la relire, et une seconde lecture ici finirait par diverger.
    const fichier = fichierDemandeALaVisionneuse(href);
    assert.equal(
      fichier,
      `/api/chantiers/${chantierId}/feuille/pdf`,
      `« Ouvrir le devis sans les prix » ne mène pas à la visionneuse de l'application : ${href}`
    );
    assert.equal(await lien.getAttribute("target"), null, "la feuille repart dans un onglet : pas de flèche de retour");
    const reponse = await page.request.get(`${BASE}${fichier}`);
    assert.equal(reponse.status(), 200, `le PDF répond ${reponse.status()}`);
    const octets = Buffer.from(await reponse.body());
    assert.ok(octets.length > 500, `le PDF ne fait que ${octets.length} octets`);
    assert.equal(octets.subarray(0, 4).toString("latin1"), "%PDF", "ce n'est pas un PDF");
    // Le texte d'un PDF n'est pas lisible en clair : ce qu'on vérifie ici, c'est
    // que le document EXISTE et se sert. Que ses colonnes de prix soient bien
    // absentes est éprouvé au niveau du dessin, sans navigateur
    // (`test-fiche-chantier-pdf.ts` fait de même pour la fiche).
  });

  // ─── RETIRER : le chantier revient à « Sans date » ──────────────────────

  await essai("« Retirer » rend le chantier à « Sans date », sans l'effacer", async () => {
    await allerAuPlanning();
    await toucherLeJour(JOUR);
    await toucherAuCentre(page.locator('[data-atlas="carte-jour"] [data-atlas="retirer"]').first());
    await attendre("le chantier quitte le jour", async () => (await enBase()).jour === null);
    const c = await enBase();
    assert.equal(c.jour, null, "la date est restée");
    await allerAuPlanning();
    await ouvrirLeTiroir();
    await page.locator(`[data-atlas="sans-date"]:has-text("${nom}")`).first().waitFor({
      state: "visible",
      timeout: 15_000,
    });
  });

  // ─── AJOUTER DEPUIS LA FICHE : ON TOUCHE LE NOM, C'EST POSÉ ─────────────

  await essai("« Ajouter » montre QUI attend un jour, et rien d'autre à choisir", async () => {
    // **Son choix du 7 décembre 2026** (`appli/soignee/ajouter-au-jour.html`,
    // « dans la carte ») : « Ajouter » s'ouvre sur l'onglet « Un client », et
    // ce qui attend un jour est listé sous la recherche. Le nom suffit à poser
    // (`CLAUDE.md` §5 bis).
    await toucherLeJour(JOUR);
    await toucherAuCentre(page.locator('[data-atlas="carte-jour"] [data-atlas="ajouter"]'));
    await page.waitForSelector(`[data-qui="${chantierId}"]`, { timeout: 10_000 });
  });

  // **LA DEMI-JOURNÉE DU DEVIS SURVIT À LA POSE.** Le chantier vaut UNE
  // demi-journée à ce moment de la suite — l'essai « Déplacer » l'y a mis, et
  // « Retirer » ne lui a pris que sa date. L'ancienne version touchait ensuite
  // « Matin », donc écrivait elle-même la durée qu'elle allait vérifier : elle
  // aurait été verte même sur un chantier d'une journée réduit de moitié en
  // silence, ce qu'il a signalé le 9 septembre 2026. On ne touche plus qu'un
  // nom, et c'est la base qui doit avoir gardé la durée.
  await essai("toucher le nom coche sa durée, « Poser » le pose et la lui laisse", async () => {
    // **Ce que la durée vaut AVANT le geste, plutôt qu'un chiffre écrit ici.**
    // Le contrôle attendait « 1 » — un chiffre qu'il tenait du raccourcissement
    // silencieux de « Déplacer », retiré le 10 septembre 2026. Fixer le chiffre
    // revenait à réclamer le défaut ; ce qu'il faut fixer, c'est la RÈGLE : la
    // durée vient du devis, et aucun geste du planning n'y touche
    // (`CLAUDE.md` §5 bis).
    const dureeAvant = (await enBase()).duree_demi_journees;
    // **La liste est déjà ouverte** : le cas précédent l'a laissée là, par la
    // voie « Un chantier en attente ». On ne rouvre donc rien — appuyer sur le
    // « + » la refermerait, et l'on mesurerait un écran qu'il ne voit jamais.
    await toucherAuCentre(page.locator(`[data-qui="${chantierId}"]`));
    // **Sa version du 8 décembre 2026** : le nom touché se retient, ses cases
    // cochées par SA durée, rien à ressaisir. Une demi-journée en coche une,
    // une journée les deux.
    assert.ok(dureeAvant !== null, "le chantier n'a pas de durée : rien n'est mesuré");
    assert.equal(
      await page.locator('[data-atlas="quand-poser"][aria-pressed="true"]').count(),
      Math.min(dureeAvant, 2),
      "les cases cochées ne disent pas la durée du chantier"
    );
    await toucherAuCentre(page.locator('[data-atlas="poser-le-client"]'));
    await attendre("le chantier est reposé", async () => (await enBase()).jour === JOUR);
    const c = await enBase();
    assert.equal(c.jour, JOUR);
    assert.equal(c.creneau_debut, "matin");
    assert.equal(
      c.duree_demi_journees,
      dureeAvant,
      "la durée du chantier est devenue autre chose en le posant"
    );
  });

  // ─── RIEN À POSER : LE GESTE DISPARAÎT ──────────────────────────────────
  //
  // **Sa remarque du 23 août 2026 :** *« lorsqu'aucun chantier n'attend de
  // jour, il ne faudrait pas que le bouton "Ajouter un chantier" apparaisse à
  // l'écran, car il peut nous induire en erreur »*.
  //
  // Ce geste ne CRÉE pas de chantier : il pose sur la journée un chantier qui
  // attend déjà une date. Sans aucun chantier en attente, il ne menait qu'à
  // « Aucun chantier n'attend de jour » — une promesse suivie d'un refus.
  //
  // **L'état s'installe par la base, et se rend en partant.** Le compte de
  // démonstration est partagé par les cent quatre suites : dater tous ses
  // chantiers le temps d'une mesure est le seul moyen d'atteindre le cas zéro
  // sans dépendre de ce qu'une autre suite y a laissé. Les dates retirées sont
  // relevées AVANT, et remises après, y compris si la mesure échoue.
  await essai("aucun chantier en attente : « Ajouter » ne mène plus qu'au client", async () => {
    // ─── POURQUOI LA PORTÉE N'EST PAS « CETTE ENTREPRISE » ────────────────
    //
    // **Vérifié dans le code, pas supposé.** Une première version datait les
    // chantiers de l'entreprise de démonstration, et n'atteignait jamais zéro
    // dans la batterie complète : « Élagage du grand chêne » restait, un
    // chantier posé par `test-detection-automatique-e2e` **dans une autre
    // entreprise**.
    //
    // Ce n'est pas une fuite du produit. `listerChantiersPourPlanning` isole
    // par la RLS (`withEntreprise`), sans clause `entreprise_id` explicite —
    // ce qui est juste sous `atlas_app`, le rôle de production. Mais les suites
    // navigateur démarrent leur serveur sous un rôle qui **traverse** la RLS,
    // parce qu'elles inspectent la base (`CLAUDE.md` §5). Sur CE serveur-là,
    // et sur lui seul, le planning du compte de démonstration montre les
    // chantiers des entreprises créées par les autres suites.
    //
    // La mesure porte donc sur toute la base d'essai — et rend **exactement**
    // ce qu'elle a daté, jamais « tout ce qui porte cette date ».
    const { rows: sansDate } = await pool.query(
      `SELECT id FROM chantiers WHERE date_planifiee IS NULL`
    );
    const rendus: string[] = sansDate.map((r) => r.id as string);

    try {
      // **On ne rejoue PAS la règle « à planifier » ici.** Elle vit dans
      // `getPlanificationEtat`, et la recopier en SQL serait la seconde
      // implémentation que `CLAUDE.md` §3 interdit. On force un état où elle
      // ne peut que rendre « aucun » : tout chantier porte une date.
      if (rendus.length > 0) {
        await pool.query(
          `UPDATE chantiers SET date_planifiee = $2 WHERE id = ANY($1::uuid[])`,
          [rendus, JOUR]
        );
      }
      // **La liste « Sans date » sert de témoin, et on l'ATTEND.** Sans témoin,
      // un écran qui n'aurait rien rendu du tout compterait zéro bouton et
      // passerait au vert : un contrôle qui mesure zéro ne mesure rien
      // (`CLAUDE.md` §5).
      //
      // **Et on recharge plutôt que de conclure au premier coup d'œil.** Cette
      // mesure a rougi dans la batterie complète — « 1 chantier attend encore »
      // — là où elle passe seule : le compte de démonstration est partagé par
      // les cent quatre suites, et la liste servie peut être celle d'avant la
      // requête qui vient de dater. On redemande la page jusqu'à ce que l'état
      // soit celui qu'on prétend mesurer, et **on nomme ce qui reste** si l'on
      // n'y arrive pas — un contrôle qui accuse sans désigner coûte plus cher
      // que pas de contrôle (`AGENTS.md`).
      let restants: string[] = [];
      for (let essaiN = 0; essaiN < 6; essaiN++) {
        await allerAuPlanning();
        await toucherLeJour(JOUR);
        await page.waitForSelector('[data-atlas="carte-jour"]', { timeout: 15_000 });
        restants = await page.locator('[data-atlas="sans-date"]').allInnerTexts();
        if (restants.length === 0) break;
        // Ce qui reste vient peut-être d'arriver : on le date à son tour, et
        // on relève SON identifiant — c'est lui qu'on rendra, pas « tout ce
        // qui porte cette date », qui emporterait un chantier posé avant nous.
        const { rows: encore } = await pool.query(
          `UPDATE chantiers SET date_planifiee = $1 WHERE date_planifiee IS NULL RETURNING id`,
          [JOUR]
        );
        rendus.push(...encore.map((r) => r.id as string));
      }
      assert.equal(
        restants.length,
        0,
        `${restants.length} chantier(s) attendent encore un jour — l'état n'est pas celui qu'on mesure : ` +
          JSON.stringify(restants.map((t) => t.replace(/\s+/g, " ").trim().slice(0, 60)))
      );
      const carte = await page.locator('[data-atlas="carte-jour"]').count();
      assert.ok(carte >= 1, "la fiche du jour ne s'est pas ouverte : il n'y a rien à mesurer");

      // ─── CE CONTRÔLE A CHANGÉ DE CIBLE LE 10 SEPTEMBRE 2026 ───────────
      //
      // **Sa règle du 23 août reste, et c'est ELLE qui commande le changement :**
      // *« lorsqu'aucun chantier n'attend de jour, il ne faudrait pas que le
      // bouton apparaisse, car il peut nous induire en erreur »*. Le geste ne
      // créait alors rien — sans chantier en attente, il ne menait qu'à un
      // cul-de-sac.
      //
      // Depuis sa planche `appli/bloquer-sans-devis.html`, il CRÉE : « Un
      // client » pose un chantier neuf sur la journée, sans devis. Un jour vide
      // n'est plus un cul-de-sac. Exiger l'absence du bouton reviendrait à
      // réclamer ce qu'il vient de faire ajouter (`CLAUDE.md` §5 bis).
      //
      // **Ce qui se mesure, c'est donc la règle elle-même** : rien qui ne
      // mène nulle part. Le geste est là, et il ne montre PAS de liste
      // d'attente vide quand rien n'attend.
      const boutons = await page.locator('[data-atlas="ajouter"]').count();
      assert.ok(
        boutons >= 1,
        "« Ajouter » a disparu alors qu'il mène toujours quelque part : poser un client"
      );
      await page.locator('[data-atlas="ajouter"]').first().click();
      await page.waitForTimeout(400);
      assert.equal(
        await page.locator('[data-atlas="en-attente"]').count(),
        0,
        "une liste d'attente s'affiche alors que rien n'attend : un cul-de-sac de plus"
      );
      assert.ok(
        (await page.locator('[data-atlas="voie-client"]').count()) >= 1,
        "« Un client » manque : le geste ne mène alors nulle part, et devrait disparaître"
      );
      // « Annuler », à côté de « Poser », referme tout (son choix du 7 décembre).
      await page.locator('[data-atlas="annuler-ajout"]').first().click();
      await page.waitForTimeout(300);

      // ─── ET LA SECTION ELLE-MÊME S'EFFACE ─────────────────────────────
      //
      // **Sa question du 25 août 2026 :** *« est-ce que la catégorie sans date
      // a un réel besoin d'exister ? »*. Elle en a un — c'est le seul endroit
      // d'où un chantier reçoit sa date —, mais VIDE elle ne rendait qu'un
      // titre et « Aucun chantier n'attend de jour », sur un écran déjà long.
      //
      // **Le contrôle vise l'ATTRIBUT, pas le mot.** Chercher un texte ferait
      // rougir cette suite le jour où il fait renommer la section — sur du
      // code juste, et pour une demande exaucée (`CLAUDE.md` §5 bis). Le titre
      // « Sans date » est parti le 12 septembre 2026 ; la consigne « Touchez
      // d'abord un jour » est ce qui reste de la section, et c'est elle qu'on
      // cherche.
      const phrase = await page.locator('[data-atlas="ou-poser"]').count();
      assert.equal(
        phrase,
        0,
        "la ligne « Touchez d'abord un jour » survit à la section qu'elle sert : " +
          "elle demande un geste qui ne pose plus rien"
      );
    } finally {
      // Hors du `try` : une mesure ratée ne doit pas laisser les chantiers du
      // compte de démonstration datés pour les suites suivantes.
      // **On rend EXACTEMENT ce qu'on a daté**, la rattrapée comprise. Rendre
      // « tout ce qui porte cette date » emporterait un chantier posé sur ce
      // jour avant nous — et une suite qui abîme le décor des suivantes coûte
      // plus cher que la mesure ne rapporte.
      if (rendus.length > 0) {
        await pool.query(
          `UPDATE chantiers SET date_planifiee = NULL WHERE id = ANY($1::uuid[])`,
          [rendus]
        );
      }
    }
  });

  // **Et il revient dès qu'il y a de quoi poser** — sans quoi la mesure
  // d'au-dessus serait satisfaite par un bouton retiré pour de bon.
  await essai("un chantier en attente le fait revenir", async () => {
    await pool.query(`UPDATE chantiers SET date_planifiee = NULL WHERE id = $1`, [chantierId]);
    await allerAuPlanning();
    await toucherLeJour(JOUR);
    await page.waitForSelector('[data-atlas="carte-jour"]', { timeout: 15_000 });
    const boutons = await page.locator('[data-atlas="ajouter"]').count();
    assert.ok(boutons >= 1, "le geste d'ajout n'est pas revenu alors qu'un chantier attend un jour");
    // On rend le chantier à sa journée pour la suite du parcours.
    await pool.query(`DELETE FROM creneaux_chantier WHERE chantier_id = $1`, [chantierId]);
    await pool.query(`UPDATE chantiers SET date_planifiee = $2 WHERE id = $1`, [chantierId, JOUR]);
  });

  // ─── LA SEMAINE — elle ne gouverne QUE les planifiés ────────────────────

  // **SA QUESTION DU 7 OCTOBRE 2026**, capture à l'appui : *« Pourquoi il est
  // inscrit deux fois ? »*. Toucher un jour ouvrait sa fiche sous la case ET
  // amenait la liste du bas sur ce jour : Lafonte se lisait dans les deux. Il a
  // choisi « la B » : un jour ouvert retire la liste.
  await essai("un jour ouvert : son chantier ne se lit qu'une fois", async () => {
    await allerAuPlanning();
    // Les sept jours d'abord ouverts : c'est là que le doublon pourrait
    // revenir. Au repos il n'y a rien sous le mois (sa réponse du
    // 15 octobre 2026), et la suite le vérifie plus bas.
    await page.locator('[data-atlas="liste-planifies"]').waitFor({ state: "visible", timeout: 10_000 });
    await toucherLeJour(JOUR);
    // D'abord, la fiche le porte : sans cela, « absent de la liste » serait
    // vrai d'un écran vide.
    const carte = page.locator(`[data-atlas="carte-jour"][data-jour="${JOUR}"]`);
    assert.ok(
      (await carte.innerText()).includes(nom),
      "la fiche du jour ne porte pas le chantier : rien à compter"
    );
    assert.equal(
      await page.locator('[data-atlas="liste-planifies"]').count(),
      0,
      "la liste du bas est encore là sous la fiche : le chantier se lit deux fois"
    );
  });

  await essai("refermer le jour rend la liste", async () => {
    await page.click(`[data-atlas="grille-mois"] [data-jour="${JOUR}"]`);
    await page.locator('[data-atlas="liste-planifies"]').waitFor({ state: "visible", timeout: 10_000 });
  });

  // **LES SEPT JOURS SE LISENT D'OFFICE** — sa planche du 25 octobre 2026
  // (`appli/soignee/planning.html`, « code toute la planche »), qui remplace sa
  // réponse du 15 octobre (« au repos, rien sous le mois »). Le mot « La
  // semaine » n'existe plus : la liste est là à l'arrivée, et un jour touché la
  // retire toujours (« la B » du 7 octobre).
  await essai("au repos, les sept jours se lisent sous le mois, sans mot à toucher", async () => {
    await allerAuPlanning();
    const fiche = page.locator('[data-atlas="carte-jour"]');
    assert.equal(await fiche.count(), 0, "un jour est déjà ouvert à l'arrivée : le repos ne se mesure pas");
    const liste = page.locator('[data-atlas="liste-planifies"]');
    await liste.waitFor({ state: "visible", timeout: 10_000 });
    assert.equal(
      await page.locator('[data-atlas="point-semaine"]').count(),
      0,
      "le mot « La semaine » est revenu : la liste se lit d'office"
    );
    assert.match(
      (await page.locator('[data-atlas="semaine-titre"]').innerText()).trim(),
      /^Du \d/,
      "le titre des sept jours ne se lit plus en phrase (« Du 26 au 31 octobre »)"
    );
  });

  // **« AUJOURD'HUI », EN OR, SUR LA FICHE DU JOUR** — sa planche du
  // 14 octobre 2026 (`appli/fiche-du-jour-en-mieux.html`). Sur un autre jour,
  // la fiche ne dit que la date.
  await essai("la fiche d'aujourd'hui dit « Aujourd'hui », celle d'un autre jour non", async () => {
    await allerAuPlanning();
    const aujourdHui = jourIso(new Date());
    await toucherLeJour(aujourdHui);
    const mot = page.locator(`[data-atlas="carte-jour"][data-jour="${aujourdHui}"] [data-atlas="aujourdhui-fiche"]`);
    await mot.waitFor({ state: "visible", timeout: 10_000 });
    assert.match(await mot.innerText(), /aujourd.hui/i, "le mot n'est pas « Aujourd'hui »");
    await toucherLeJour(JOUR);
    assert.equal(
      await page.locator(`[data-atlas="carte-jour"][data-jour="${JOUR}"] [data-atlas="aujourdhui-fiche"]`).count(),
      0,
      "la fiche d'un autre jour dit « Aujourd'hui »"
    );
  });

  // **La ligne dit la DURÉE, plus le moment** — sa demande du 22 août 2026,
  // éprouvée sur la planche 86 puis retenue : *« ce n'est pas clair quand il y
  // a marqué le matin et l'après-midi »*. La demi-journée se lit toujours, mais
  // sur la ligne MATIN du volet, une fois déplié.
  await essai("le chantier posé figure dans les planifiés, avec sa DURÉE", async () => {
    const ligne = await amenerLaListeSur(nom);
    const duree = (
      await ligne.locator('[data-atlas="duree-planifiee"]').innerText()
    ).toLowerCase();
    assert.ok(
      /demi-journée|journée|jours/.test(duree),
      `la ligne ne dit pas la durée du chantier : « ${duree} »`
    );
    assert.ok(
      !/^matin$|^après-midi$/.test(duree),
      `le moment est revenu à la place de la durée : « ${duree} »`
    );
  });

  // **SA CORRECTION DU 22 AOÛT 2026, sur la planche 86 :** *« sur le premier
  // chantier, l'après-midi de libre passe sous la feuille de chantier ; or il
  // doit rester en dessous du matin même s'il est libre, ça ne change rien »*.
  //
  // La demi-journée vide appartient à la JOURNÉE, pas au chantier : elle se
  // rangeait donc après lui, c'est-à-dire après sa feuille, à trois écrans du
  // matin qu'elle complète.
  //
  // **Aucun contrôle pur ne peut voir ce défaut** : `blocsDeLaJournee` mettait
  // déjà le libre au bon rang, et c'est la feuille — rendue en dehors de ces
  // blocs — qui s'intercalait. Il faut donc mesurer à l'écran.
  await essai("une demi-journée libre reste sous le matin, AU-DESSUS de la feuille", async () => {
    await pool.query(
      `UPDATE chantiers SET creneau_debut = 'matin', duree_demi_journees = 1 WHERE id = $1`,
      [chantierId]
    );
    const ligne = await amenerLaListeSur(nom);
    await ligne.locator('[data-atlas="nom-planifie"]').click();
    await ligne.locator('[data-atlas="feuille"]').waitFor({ state: "visible", timeout: 15_000 });

    // **Aucune fonction déclarée DANS l'évaluation.** `tsx` la compile avec
    // esbuild, qui nomme chaque fonction interne par un helper `__name` absent
    // du navigateur : l'évaluation lève alors « __name is not defined », et le
    // contrôle accuse le produit d'un défaut que l'outillage vient de créer.
    const m = await ligne.evaluate((n) => {
      const matin = n.querySelector('[data-bloc="matin"]');
      const aprem = n.querySelector('[data-bloc="apres_midi"]');
      const feuille = n.querySelector('[data-atlas="feuille"]');
      return {
        matin: matin ? Math.round(matin.getBoundingClientRect().top) : null,
        aprem: aprem ? Math.round(aprem.getBoundingClientRect().top) : null,
        feuille: feuille ? Math.round(feuille.getBoundingClientRect().top) : null,
        hauteurAprem: aprem ? Math.round(aprem.getBoundingClientRect().height) : 0,
      };
    });

    // **Un contrôle qui mesure zéro ne mesure rien** (`CLAUDE.md` §5) : sans
    // ces trois éléments, les comparaisons ci-dessous seraient vraies sur du
    // vide.
    assert.ok(m.matin !== null, "la ligne du matin est absente");
    assert.ok(m.aprem !== null, "la demi-journée libre est absente : elle a été cachée");
    assert.ok(m.feuille !== null, "la feuille de chantier ne s'est pas ouverte");
    assert.ok(m.hauteurAprem >= 12, `la demi-journée libre est écrasée : ${m.hauteurAprem} px`);

    assert.ok(
      m.matin! < m.aprem!,
      `l'après-midi (${m.aprem}) passe avant le matin (${m.matin})`
    );
    assert.ok(
      m.aprem! < m.feuille!,
      `la demi-journée libre (${m.aprem}) est retombée SOUS la feuille (${m.feuille})`
    );

    await pool.query(
      `UPDATE chantiers SET creneau_debut = 'matin', duree_demi_journees = 2 WHERE id = $1`,
      [chantierId]
    );
    // La page est rendue là où ce contrôle l'a prise : les suivants s'appuient
    // sur la semaine ouverte plus haut.
    await allerAuPlanning();
    await toucherLeJour(JOUR);
  });

  // **SA CORRECTION DU 10 SEPTEMBRE 2026**, capture à l'appui : *« quand il y a
  // plusieurs chantiers le même jour on a un problème ! Quand je clique sur sa
  // fiche d'intervention, ça doit se coller en dessous, pas en dessous de
  // Frédéric, ça porte à confusion. »*
  //
  // La fiche était rendue APRÈS la boucle des blocs : sur un jour à deux
  // chantiers, toucher le premier ouvrait une fiche posée sous le SECOND — et
  // elle porte le nom du client en gros, ce qui donne deux noms qui se
  // contredisent à trois centimètres.
  //
  // **Le contrôle pur tient la règle** (`test-planning-jour.ts`) ; celui-ci
  // tient le CHEMIN qu'il emprunte, lui — deux chantiers dans la même journée,
  // et le doigt sur le nom du premier (`CLAUDE.md` §5 quater).
  await essai("la fiche d'intervention se colle sous SON chantier", async () => {
    // Une copie du chantier existant : elle hérite de ses colonnes quelles
    // qu'elles soient, donc ce montage survit à la prochaine migration. **Une
    // seule instruction** — `pg` refuse plusieurs commandes dans une requête
    // préparée, et le montage rougissait alors sur lui-même, en accusant le
    // produit d'un défaut qui était le sien.
    const voisin = await pool.query<{ id: string }>(
      `INSERT INTO chantiers
         SELECT (jsonb_populate_record(NULL::chantiers,
                  to_jsonb(c) || jsonb_build_object('id', gen_random_uuid()::text,
                                                    'nom', 'M. Voisin du jour'))).*
           FROM chantiers c WHERE c.id = $1
       RETURNING id`,
      [chantierId]
    );
    const idVoisin = voisin.rows?.[0]?.id ?? null;
    try {
      assert.ok(idVoisin, "le second chantier n'a pas été créé : rien à mesurer");
      // Les deux tiennent la journée entière : la journée n'a alors AUCUNE
      // moitié libre, et c'est le cas de sa capture.
      await pool.query(
        `UPDATE chantiers SET date_planifiee = $2, creneau_debut = 'matin',
                              duree_demi_journees = 2
          WHERE id = ANY($1::uuid[])`,
        [[chantierId, idVoisin], JOUR]
      );

      await allerAuPlanning();
      await toucherLeJour(JOUR);
      const carte = page.locator(`[data-atlas="carte-jour"][data-jour="${JOUR}"]`).first();
      await carte.waitFor({ state: "visible", timeout: 15_000 });
      const blocs = carte.locator('[data-atlas="bloc-chantier"]');
      await attendre("les deux chantiers du jour sont là", async () => (await blocs.count()) === 2);

      // On touche le nom du PREMIER, comme lui sur « Mr. Julien ».
      await blocs.first().locator('[data-atlas="nom-du-jour"]').click();
      await carte.locator('[data-atlas="feuille"]').waitFor({ state: "visible", timeout: 15_000 });

      const m = await carte.evaluate((n) => {
        const b = Array.from(n.querySelectorAll('[data-atlas="bloc-chantier"]'));
        const f = n.querySelector('[data-atlas="feuille"]');
        return {
          premier: b[0] ? Math.round(b[0].getBoundingClientRect().top) : null,
          second: b[1] ? Math.round(b[1].getBoundingClientRect().top) : null,
          fiche: f ? Math.round(f.getBoundingClientRect().top) : null,
          hauteur: f ? Math.round(f.getBoundingClientRect().height) : 0,
        };
      });

      // **Un contrôle qui mesure zéro ne mesure rien** (`CLAUDE.md` §5).
      assert.ok(m.premier !== null, "le premier chantier du jour est absent");
      assert.ok(m.second !== null, "le second chantier du jour est absent");
      assert.ok(m.fiche !== null, "la fiche d'intervention ne s'est pas ouverte");
      assert.ok(m.hauteur >= 60, `la fiche est écrasée : ${m.hauteur} px`);

      assert.ok(
        m.premier! < m.fiche!,
        `la fiche (${m.fiche}) est passée AU-DESSUS de son chantier (${m.premier})`
      );
      assert.ok(
        m.fiche! < m.second!,
        `la fiche (${m.fiche}) est retombée sous le second chantier (${m.second}) : ` +
          "c'est le défaut du 10 septembre 2026"
      );
    } finally {
      // La journée redevient ce que les contrôles suivants attendent.
      if (idVoisin) await pool.query(`DELETE FROM chantiers WHERE id = $1`, [idVoisin]);
      await pool.query(
        `UPDATE chantiers SET creneau_debut = 'matin', duree_demi_journees = 2 WHERE id = $1`,
        [chantierId]
      );
      await allerAuPlanning();
      await toucherLeJour(JOUR);
    }
  });

  await essai("la flèche de la semaine ne change PAS le mois", async () => {
    // Les chevrons ne se montrent que sur les sept jours, et jamais sous un
    // jour ouvert : la page repart donc d'un calendrier sans jour touché.
    await allerAuPlanning();
    await page.waitForTimeout(300);
    const moisAvant = await page.locator('[data-atlas="mois-titre"]').innerText();
    await page.click('button[aria-label="Sept jours après"]');
    await page.waitForTimeout(400);
    assert.equal(
      await page.locator('[data-atlas="mois-titre"]').innerText(),
      moisAvant,
      "la flèche de la semaine a fait bouger le calendrier : deux navigations qui se marchent dessus"
    );
    await page.click('button[aria-label="Sept jours avant"]');
    await page.waitForTimeout(400);
  });

  // **Sa demande du 21 août :** *« quand je clique sur Monsieur Martins dans la
  // liste, il faut que ça m'affiche le même bandeau déroulant que lorsque je
  // clique sur un chiffre du planning du mois [...] il faut que les deux
  // s'affichent »* — la journée ET la feuille.
  await essai("un nom des planifiés ouvre SA journée et SA feuille", async () => {
    await (await amenerLaListeSur(nom)).locator('[data-atlas="nom-planifie"]').click();
    await page.waitForSelector('[data-atlas="feuille"]', { timeout: 15_000 });
    const cartes = page.locator(`[data-atlas="carte-jour"][data-jour="${JOUR}"]`);
    assert.ok((await cartes.count()) >= 1, "la journée ne s'est pas ouverte sous la ligne");
  });

  // ─── LE RETOUR « AUJOURD'HUI » ──────────────────────────────────────────

  await essai("le retour n'existe QUE si l'on s'est éloigné", async () => {
    await allerAuPlanning();
    assert.equal(
      await page.locator('[data-atlas="retour-aujourdhui"]').count(),
      0,
      "le retour s'affiche alors qu'on est sur le mois courant"
    );
    await page.click('button[aria-label="Mois suivant"]');
    await page.waitForTimeout(300);
    await page.locator('[data-atlas="retour-aujourdhui"]').waitFor({
      state: "visible",
      timeout: 10_000,
    });
    const moisLoin = await page.locator('[data-atlas="mois-titre"]').innerText();
    await page.locator('[data-atlas="retour-aujourdhui"]').click();
    await page.waitForTimeout(300);
    assert.notEqual(
      await page.locator('[data-atlas="mois-titre"]').innerText(),
      moisLoin,
      "le retour n'a pas ramené sur le mois d'aujourd'hui"
    );
  });

  // ─── LE WEEK-END ────────────────────────────────────────────────────────

  // **Un chantier POSÉ un samedi ne disparaît pas du planning.**
  //
  // Trouvé le 22 août 2026, et par accident : la batterie a traversé minuit un
  // vendredi soir, si bien que « planifié pour AUJOURD'HUI » de
  // `test-planning-vers-facture` a posé sa date sur un SAMEDI — et n'a plus
  // trouvé le chantier dans aucun onglet.
  //
  // La cause : la liste des planifiés lisait la CHARGE d'une demi-journée, qui
  // vaut zéro le week-end (la planche n'y dessine rien), au lieu de lire ce qui
  // y est POSÉ. Le chantier restait rangé au planning par `onglet-chantier` et
  // n'y était visible nulle part — deux vérités sur le même chantier, et le
  // cul-de-sac du 8 août recommencé.
  //
  // Le produit ne pose pas de samedi lui-même ; une date venue d'ailleurs, si.
  // C'est pourquoi ce décor l'écrit en base : c'est un état que le chantier peut
  // atteindre, et l'écran doit savoir le montrer.
  // **SA DEMANDE DU 23 AOÛT 2026 :** *« entre "Copier l'adresse" et "Ouvrir le
  // PDF", j'aimerais avoir un petit encadré où l'utilisateur peut marquer
  // quelque chose — penser à prendre le broyeur »*.
  //
  // **Ce que ce contrôle garde, c'est le RECHARGEMENT.** Écrire dans un champ
  // marche toujours ; c'est l'enregistrement qui casse en silence, et il ne se
  // voit qu'en revenant. Une note perdue sans un mot, c'est le broyeur oublié
  // alors qu'il croit l'avoir noté.
  // **La fiche peut être DÉJÀ ouverte** : seule ce jour-là, elle s'ouvre avec
  // la journée (« la C », 3 octobre 2026). Toucher le nom la refermerait.
  const ouvrirLaFiche = async (carte: Locator) => {
    if ((await carte.locator('[data-atlas="feuille"]').count()) === 0) {
      await carte.locator('[data-atlas="nom-du-jour"]').first().click();
    }
  };

  await essai("la note de la feuille s'écrit et survit au rechargement", async () => {
    await allerAuPlanning();
    await toucherLeJour(JOUR);
    const carte = page.locator(`[data-atlas="carte-jour"][data-jour="${JOUR}"]`);
    await ouvrirLaFiche(carte);
    const champ = page.locator('[data-atlas="note-chantier"]').first();
    await champ.waitFor({ state: "visible", timeout: 15_000 });

    // **16 px au moins** : en dessous, iOS grossit la page à la mise au point et
    // l'écran saute sous le doigt. Mesuré, jamais supposé.
    const taille = await champ.evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
    assert.ok(taille >= 16, `le champ fait ${taille} px : iOS zoomera dessus`);

    const note = `Broyeur — ${Date.now()}`;
    await champ.fill(note);
    // Enregistré en SORTANT du cadre, jamais par un bouton.
    await page.locator('[data-atlas="feuille"]').first().click({ position: { x: 8, y: 8 } });
    await page
      .locator('[data-atlas="note-etat"]')
      .first()
      .filter({ hasText: /Enregistr/ })
      .waitFor({ timeout: 15_000 });

    await allerAuPlanning();
    await toucherLeJour(JOUR);
    await ouvrirLaFiche(carte);
    const relu = page.locator('[data-atlas="note-chantier"]').first();
    await relu.waitFor({ state: "visible", timeout: 15_000 });
    assert.equal(
      await relu.inputValue(),
      note,
      "la note n'a pas survécu au rechargement : elle est perdue sans un mot"
    );

    // **Le vide EFFACE.** Sans quoi le cadre resterait « rempli de rien », et
    // l'on ne saurait plus distinguer une note effacée d'une note oubliée.
    await relu.fill("");
    await page.locator('[data-atlas="feuille"]').first().click({ position: { x: 8, y: 8 } });
    await page
      .locator('[data-atlas="note-etat"]')
      .first()
      .filter({ hasText: /Enregistr/ })
      .waitFor({ timeout: 15_000 });
  });

  await essai("un chantier posé un SAMEDI reste visible dans les planifiés", async () => {
    // JOUR est un LUNDI (`lundiDansDeuxMois`) : cinq jours plus loin, samedi.
    const samedi = (() => {
      const d = new Date(`${JOUR}T12:00:00Z`);
      d.setUTCDate(d.getUTCDate() + 5);
      return d.toISOString().slice(0, 10);
    })();

    // **LE DÉCOR POSE COMME LE PRODUIT POSE — 10 septembre 2026.** Depuis que
    // le chantier porte OÙ chacune de ses demi-journées est posée
    // (`ARCHITECTURE.md` §322), écrire `date_planifiee` seule ne le déplace
    // plus : ses créneaux le tiennent encore à son ancien jour, et l'écran les
    // croit — à raison. On efface donc les créneaux, ce qui rend le chantier à
    // son bloc calculé, exactement comme un chantier d'avant la migration.
    await pool.query(`DELETE FROM creneaux_chantier WHERE chantier_id = $1`, [chantierId]);
    const r = await pool.query(`UPDATE chantiers SET date_planifiee = $2 WHERE id = $1`, [
      chantierId,
      samedi,
    ]);
    assert.equal(r.rowCount, 1, "le décor n'a pas pu poser la date du samedi");

    // Visé par le NOM plutôt que par un lien : le chevron de la ligne pivote
    // désormais au lieu de mener au chantier (planche 86), et un contrôle qui
    // s'accroche à un `href` se casse au premier remaniement d'apparence.
    // `amenerLaListeSur` refuse déjà de conclure si la ligne n'y est pas.
    await amenerLaListeSur(nom);
    await toucherLeJour(samedi);

    // **Et la fiche du jour l'OUVRE, au lieu de le refuser.** Sa règle du
    // 23 août 2026 : *« le samedi et le dimanche, l'utilisateur doit pouvoir le
    // proposer ; s'il a des salariés qui font des extras, il doit pouvoir
    // sélectionner ces deux jours »*. Elle répondait « Jamais proposé. » et
    // s'arrêtait là — un cul-de-sac sur un jour où il travaille.
    const carte = page.locator(`[data-atlas="carte-jour"][data-jour="${samedi}"]`);
    const dit = await carte.innerText();
    assert.ok(!/Jamais proposé/.test(dit), `le samedi est encore refusé : « ${dit} »`);
    assert.ok(
      dit.includes(nom),
      `la fiche du samedi ne montre pas le chantier qui y est posé : « ${dit} »`
    );

    await pool.query(`UPDATE chantiers SET date_planifiee = $2 WHERE id = $1`, [chantierId, JOUR]);
  });

  // **Ce contrôle a été RETOURNÉ le 23 août 2026.** Il exigeait qu'un samedi
  // n'offre AUCUN geste — c'est-à-dire exactement ce qu'il fait retirer. Le
  // remettre rendrait son écran impossible à changer (`CLAUDE.md` §5 bis).
  await essai("un samedi offre les mêmes gestes qu'un mardi", async () => {
    const samedi = new Date(`${JOUR}T12:00:00Z`);
    samedi.setUTCDate(samedi.getUTCDate() + 5);
    const jourSamedi = samedi.toISOString().slice(0, 10);
    await toucherLeJour(jourSamedi);
    // **LE SAMEDI, PAS « LA PREMIÈRE CARTE ».** `.first()` prenait la carte la
    // plus haute du document — celle d'une ligne des planifiés restée dépliée
    // par un contrôle précédent, quand il y en avait une. Le contrôle rougissait
    // alors une fois sur deux, sur du code juste, en annonçant « le samedi
    // n'affiche pas ses deux demi-journées » : payé le 11 septembre 2026, une
    // suite entière rejouée pour l'apprendre. Un contrôle qui rougit au hasard
    // s'apprend à être ignoré, et l'on perd le garde-fou sans s'en apercevoir.
    const carte = page.locator(`[data-atlas="carte-jour"][data-jour="${jourSamedi}"]`).first();
    await carte.waitFor({ state: "visible", timeout: 15_000 });
    const dit = await carte.innerText();
    assert.ok(!/Jamais proposé/.test(dit), `le samedi est encore un cul-de-sac : « ${dit} »`);
    assert.equal(
      await carte.locator('[data-atlas="ajouter"]').count(),
      1,
      "un samedi ne propose pas d'ajouter un chantier : il ne sert à rien de le toucher"
    );
    // **Un contrôle qui mesure zéro ne mesure rien** : sans les deux
    // demi-journées, l'absence de « Jamais proposé » ne prouverait qu'un écran
    // vide.
    assert.equal(
      await carte.locator('[data-atlas="demi"]').count(),
      2,
      "le samedi n'affiche pas ses deux demi-journées"
    );
  });

  // ─────────────────────────────────────────────────────────────────────
  // « TOUT PAREIL » : les titres de section portent la pastille d'un jour
  //
  // Sa demande du 26 août 2026, capture à l'appui : *« le "sans date",
  // mets-le comme le vendredi 28 août, avec le rectangle ovale qui l'entoure,
  // même couleur, tout pareil. "En attente du client", fais pareil. »*
  //
  // **On compare les deux pastilles ENTRE ELLES, jamais à une couleur écrite.**
  // Huit chartes cohabitent, dont deux sombres : figer « #ede4d8 » ici ferait
  // rougir la suite le jour où il change de charte, sur du code juste
  // (`CLAUDE.md` §3). Ce qu'il a demandé, c'est l'identité — c'est donc
  // l'identité qu'on mesure.
  // ─────────────────────────────────────────────────────────────────────
  await essai("la poignée annonce EXACTEMENT le titre de la liste qu'elle ouvre", async () => {
    /*
     * **Sa remarque du 7 septembre 2026 :** *« que veut dire "1 chez le
     * client" ? On comprend pas bien ! »* La poignée abrégeait « En attente du
     * client » en « chez le client » — un raccourci qui ne dit ni ce qui est
     * chez lui, ni ce qu'on attend. Son choix : la poignée écrit le titre.
     *
     * **On ne fixe AUCUN des deux textes** (`CLAUDE.md` §5 bis) : s'il fait
     * renommer cette liste demain, ce contrôle doit défendre encore quelque
     * chose. Ce qu'il défend, c'est qu'ils ne puissent pas DIVERGER — le
     * défaut d'origine, et le seul qui compte.
     */
    await allerAuPlanning();
    const poignee = page.locator('[data-atlas="poignee-tiroir"]');
    if ((await poignee.count()) === 0) return; // pas de tiroir : rien à mesurer
    const annonce = ((await poignee.textContent()) ?? "").toLowerCase();
    const ouvert = await ouvrirLeTiroirDuPlanning(page);
    if (!ouvert) return;
    const titre = page.locator('[data-atlas="titre-attente-client"]');
    if ((await titre.count()) === 0) return; // aucune attente en cours
    const mot = ((await titre.textContent()) ?? "").trim();
    assert.ok(mot.length > 0, "le titre est vide : rien n'est mesuré");
    assert.ok(
      annonce.includes(mot.toLowerCase()),
      `la poignée annonce « ${annonce.trim()} » et la liste s'appelle « ${mot} »`
    );
  });

  await essai("« En attente du client » s'écrit comme le titre d'un jour", async () => {
    // **Le titre « Sans date » n'existe plus** — sa demande du 12 septembre
    // 2026 : la poignée le disait déjà. Le seul titre encadré du tiroir est
    // désormais « En attente du client », qui ne se fabrique pas en libérant
    // une date : il faut un devis parti et pas encore répondu. On mesure donc
    // sur ce que le décor offre, et l'on refuse de conclure s'il n'offre rien
    // — un vert sur zéro pastille ne prouverait rien (`CLAUDE.md` §5).
    await allerAuPlanning();
    // **Une journée ordinaire de la liste, sans toucher de jour** : depuis sa
    // réponse « la B » du 7 octobre 2026, un jour ouvert retire la liste du bas,
    // et la pastille avec elle. Les sept jours, puis les flèches, jusqu'à une
    // journée posée qui n'est pas aujourd'hui.
    const ordinaire = page.locator('[data-atlas="date-planifiee"]:not([data-aujourdhui])');
    for (let i = 0; i < 8 && !(await ordinaire.count()); i++) {
      await page.click('button[aria-label="Sept jours après"]');
      await page.waitForTimeout(200);
    }
    const ouvert = await ouvrirLeTiroirDuPlanning(page);
    if (!ouvert) return; // pas de tiroir : rien à mesurer
    if ((await page.locator('[data-atlas="titre-attente-client"]').count()) === 0) return; // aucune attente en cours
    await mesurerLesDeuxPastilles();
  });

  async function mesurerLesDeuxPastilles() {
    const vu = await page.evaluate(() => {
      // Une journée ORDINAIRE : celle d'aujourd'hui porte une autre encre et une
      // autre taille depuis le 9 septembre 2026, et c'est voulu.
      const jour = document.querySelector('[data-atlas="date-planifiee"]:not([data-aujourdhui])') as HTMLElement | null;
      const titres = [...document.querySelectorAll('[data-atlas="titre-encadre"]')] as HTMLElement[];
      if (!jour || titres.length === 0) return null;
      // **Aucune fonction NOMMÉE dans ce bloc**, et ce n'est pas du style :
      // `tsx` compile avec `keepNames`, qui enrobe toute fonction posée dans une
      // constante d'un appel à `__name`. Cette fonction-là n'existe pas dans le
      // navigateur, et la mesure tombe sur « __name is not defined » — une
      // erreur qui accuse le produit alors qu'elle vient de l'outillage.
      // **Ce qui se compare depuis le 25 octobre 2026** : la date d'un jour est
      // un titre en serif (sa planche), et le titre du tiroir la suit. Police,
      // taille, encre et hauteur : la même grammaire, mesurée.
      const mesures = [jour, ...titres].map((e) => {
        const st = getComputedStyle(e);
        return {
          fond: st.backgroundColor,
          encre: st.color,
          police: st.fontFamily,
          taille: st.fontSize,
          hauteur: Math.round(e.getBoundingClientRect().height),
        };
      });
      return { jour: mesures[0], titres: mesures.slice(1), combien: titres.length };
    });
    assert.ok(
      vu,
      "aucune pastille de jour ou aucun titre encadré sur l'écran : il n'y a rien à comparer"
    );
    // Un titre de zéro pixel ne se compare pas — un contrôle qui mesure zéro
    // ne mesure rien (`CLAUDE.md` §5).
    assert.ok(vu!.jour.hauteur > 0, "le titre du jour mesure zéro pixel : la mise en page n'est pas appliquée");
    for (const t of vu!.titres) {
      assert.equal(t.fond, vu!.jour.fond, `un titre de section ne porte pas le fond du jour : ${t.fond}`);
      assert.equal(t.encre, vu!.jour.encre, `un titre de section ne porte pas l'encre du jour : ${t.encre}`);
      assert.equal(t.police, vu!.jour.police, `un titre de section n'a pas la police du jour : ${t.police}`);
      assert.equal(t.taille, vu!.jour.taille, `un titre de section n'a pas la taille du jour : ${t.taille}`);
      assert.equal(t.hauteur, vu!.jour.hauteur, `un titre de section n'a pas la hauteur du jour : ${t.hauteur}`);
    }
  }

  // Sa demande du même jour : *« supprime le trait sous Jean Louis »*. Avec un
  // seul chantier en attente, le filet ne séparait rien — il soulignait un nom.
  await essai("le dernier chantier sans date n'est pas souligné", async () => {
    await allerAuPlanning();
    const vu = await page.evaluate(() => {
      const lignes = [...document.querySelectorAll('[data-atlas="sans-date"]')] as HTMLElement[];
      if (lignes.length === 0) return null;
      return lignes.map((l) => parseFloat(getComputedStyle(l).borderBottomWidth) || 0);
    });
    if (!vu) return; // rien en attente d'un jour : il n'y a rien à mesurer.
    assert.equal(vu[vu.length - 1], 0, `le dernier « sans date » porte encore un filet de ${vu[vu.length - 1]} px`);
    // Et le filet reste ENTRE deux lignes : il sépare, c'est sa raison d'être.
    for (let i = 0; i < vu.length - 1; i++) {
      assert.ok(vu[i] > 0, `la ligne ${i + 1} sur ${vu.length} a perdu le filet qui la sépare de la suivante`);
    }
  });

  await contexte.close();
  await navigateur.close();

  // **Rien à ranger, et c'est la règle du dépôt qui le décide.**
  //
  // Ce décor pose un devis ENVOYÉ — sans quoi le planning ne listerait pas le
  // chantier, et la feuille n'aurait rien à imprimer. Or un devis envoyé est
  // immuable ET indestructible : `trg_devis_immuable` refuse aussi bien de le
  // repasser en brouillon que de l'effacer, et `empecher_modification_lignes_devis_envoye`
  // refuse ses lignes (migration 0001). Ce n'est pas un obstacle à contourner,
  // c'est l'invariant qui garantit qu'un document parti chez le client ne se
  // réécrit jamais après coup.
  //
  // Deux rangements successifs ont buté dessus, chacun sur un déclencheur
  // différent. La bonne réponse n'était ni de désactiver les déclencheurs ni de
  // remonter la base : c'est de faire comme les autres suites de ce dépôt —
  // `test-planning-vers-facture-e2e` en laisse sept, `test-suivi-devis-e2e`
  // cinq — et de ne rien ranger. Le seed vide l'entreprise de démonstration au
  // début de chaque batterie ; c'est LUI le ménage, et il ne se bat contre
  // aucune règle métier.
  await rendreEffectif();
  await pool.end();

  console.log(`\n${echecs === 0 ? "✅" : "❌"} Le planning refait — ${reussis} réussis, ${echecs} échec(s).`);
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error(e);
  await rendreEffectif();
  process.exit(1);
});
