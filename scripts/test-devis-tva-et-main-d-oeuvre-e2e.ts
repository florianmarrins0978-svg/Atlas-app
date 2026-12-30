/**
 * ─── LE DEVIS ENTIER, TVA CHANGÉE PLUSIEURS FOIS, ET LA MAIN D'ŒUVRE ─────────
 *
 * **Sa demande du 16 décembre 2026 :** *« J'ai écrit un devis, j'ai ajouté une
 * TVA à 10 et ma ligne s'est supprimée ! Je veux que tu me testes l'entièreté
 * du devis, change plusieurs fois de TVA ; également la main d'œuvre : quand
 * j'ajoute celle de mes partenaires elle s'affiche à 0, je veux également
 * pouvoir marquer le nombre de gars pour les partenaires comme pour moi ! »*
 *
 * Tout passe par l'écran, au doigt, comme lui (`CLAUDE.md` §5 quater). Après
 * chaque geste, trois questions et une seule réponse attendue :
 *
 * - **la base** a-t-elle chaque ligne, à son taux ?
 * - **l'écran** montre-t-il les mêmes lignes, dans les mêmes TVA ?
 * - **au rechargement**, les deux disent-ils encore la même chose ?
 *
 * La ligne perdue du 16 décembre ne s'est pas reproduite (une dizaine de
 * séquences, réseau lent et clavier Android compris) : cette suite la guette
 * à chaque pas. Elle a trouvé autre chose : une TVA ramenée au taux du devis
 * gardait ce taux écrit en dur, et ne suivait plus le devis ensuite
 * (`tauxEnBase`, `src/lib/reduction-devis.ts`).
 */
import { lancerNavigateur, ECRAN_DU_PATRON } from "./e2e-browser";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import type { Page } from "playwright";
import { creerPuisFiche } from "./_creer-chantier-e2e";
import { ADRESSE } from "./_adresse";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const BASE = ADRESSE;
// Ses deux écrans de main d'œuvre, à regarder : la feuille, puis le devis.
const CAPTURES = process.env.CAPTURES_E2E ?? "/tmp/captures-atlas";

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

type EnBase = { libelle: string; taux: string | null; prix: string | null; quantite: string; montant: string; mo: boolean; aChiffrer: boolean; unite: string | null };

async function lignesEnBase(chantierId: string): Promise<EnBase[]> {
  return (
    await pool.query(
      `SELECT libelle, taux_tva::text AS taux, prix_unitaire::text AS prix, quantite::text AS quantite,
              montant::text AS montant, main_doeuvre AS mo, a_chiffrer AS "aChiffrer", unite
         FROM lignes_prix WHERE chantier_id = $1 ORDER BY ordre, created_at`,
      [chantierId]
    )
  ).rows as EnBase[];
}

/** Ce que l'écran peint : chaque ligne, sous le taux de la TVA qui la groupe. */
async function lignesALEcran(page: Page): Promise<{ tva: string; libelle: string }[]> {
  return (await page.evaluate(`(() => {
    const out = [];
    document.querySelectorAll("[data-glisser-tva]").forEach((bloc) => {
      const tva = bloc.getAttribute("data-glisser-tva");
      bloc.querySelectorAll('[role="textbox"][aria-label^="Description"]').forEach((d) => {
        out.push({ tva, libelle: d.innerText.trim() });
      });
    });
    return out;
  })()`)) as { tva: string; libelle: string }[];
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

const taux = (l: EnBase, duDevis: string) => Number(l.taux ?? duDevis).toString();

async function main() {
  const marque = Date.now();
  const ent = (
    await pool.query(
      `SELECT m.entreprise_id FROM membres_entreprise m JOIN users u ON u.id = m.utilisateur_id WHERE u.email = 'demo@atlas.local' LIMIT 1`
    )
  ).rows[0].entreprise_id as string;

  // Son cas exact : un partenaire à la journée, et AUCUNE marge enregistrée.
  // La marge générale est vidée pour l'essai, puis rendue.
  const margeAvant = (await pool.query(`SELECT main_oeuvre FROM marges_achat WHERE entreprise_id = $1`, [ent])).rows[0];
  await pool.query(`UPDATE marges_achat SET main_oeuvre = NULL WHERE entreprise_id = $1`, [ent]);
  const societe = async (nom: string, marge: string | null) =>
    (
      await pool.query(`INSERT INTO societes_achat (entreprise_id, rubrique, nom, marge) VALUES ($1, 'partenaire', $2, $3) RETURNING id`, [
        ent,
        nom,
        marge,
      ])
    ).rows[0].id as string;
  const prix = async (societeId: string, nom: string, unite: string, prixHt: string) =>
    (
      await pool.query(
        `INSERT INTO prix_achat (entreprise_id, societe_id, nom, unite, prix_ht, source) VALUES ($1, $2, $3, $4, $5, 'essai') RETURNING id`,
        [ent, societeId, nom, unite, prixHt]
      )
    ).rows[0].id as string;
  const idArbres = await societe(`Arbres des jardins ${marque}`, null);
  const idDurand = await societe(`Durand ${marque}`, "1.10");
  const idPaves = await societe(`Pavés ${marque}`, null);
  const prixArbres = await prix(idArbres, "M.O", "journée", "350");
  const prixDurand = await prix(idDurand, "Élagage", "heure", "60");
  const prixPaves = await prix(idPaves, "Pose de pavés", "m²", "40");

  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({ ...ECRAN_DU_PATRON });
  const page = await contexte.newPage();
  const erreurs: string[] = [];
  page.on("pageerror", (e) => erreurs.push(e.message));

  try {
    await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
    await page.fill('input[name="email"]', "demo@atlas.local");
    await page.fill('input[name="password"]', "demo1234");
    await page.click('button[type="submit"]');
    await page.waitForURL(`${BASE}/`, { timeout: 20_000 });

    // ── I. LA TVA, CHANGÉE PLUSIEURS FOIS ────────────────────────────────────
    await page.goto(`${BASE}/chantiers/nouveau`, { waitUntil: "networkidle" });
    await page.fill('input[placeholder="Bernard"]', `M. Tva ${marque}`);
    const chantierId = await creerPuisFiche(page);
    const url = `${BASE}/chantiers/${chantierId}/devis-complet`;
    await page.goto(url, { waitUntil: "networkidle" });
    const duDevis = async () =>
      (await pool.query(`SELECT taux_tva::text AS t FROM devis WHERE chantier_id = $1 ORDER BY numero_version DESC LIMIT 1`, [chantierId])).rows[0]
        .t as string;

    const ecrire = async (n: number, libelle: string, prixHt: string) => {
      await page.getByLabel(`Description ${n}`).click();
      await page.keyboard.type(libelle);
      await page.getByLabel(`Prix unitaire ${n}`).click();
      await page.keyboard.type(prixHt);
      // Quitter la case, comme lui quand il touche ailleurs : le prix part.
      await page.getByLabel(`Description ${n}`).click();
    };
    const ajouterUneTva = async (t: string) => {
      await page.getByRole("button", { name: "Ajouter une TVA" }).click();
      const champ = page.locator('[data-atlas="feuille-tva"] input').first();
      await champ.waitFor();
      await champ.fill(t);
      await page.getByRole("button", { name: new RegExp(`Ajouter la TVA à ${t.replace(".", ",")}`) }).click();
      // La TVA neuve se peint quand la base l'a créée : comme lui, on attend de la voir.
      await page.getByLabel(`Taux de TVA de la catégorie ${t.replace(".", ",")} %`).waitFor();
    };
    const changerLaTva = async (de: string, vers: string) => {
      const champ = page.getByLabel(`Taux de TVA de la catégorie ${de.replace(".", ",")} %`);
      await champ.click();
      await champ.fill(vers);
      await page.getByLabel("Description 1").click();
    };
    /** Écran et base d'accord, ligne pour ligne et TVA pour TVA. */
    const accord = async (attendu: { libelle: string; tva: string }[], quoi: string) => {
      const d = await duDevis();
      const base = await quand(
        () => lignesEnBase(chantierId),
        (l) => JSON.stringify(l.filter((x) => x.libelle).map((x) => ({ libelle: x.libelle, tva: taux(x, d) }))) === JSON.stringify(attendu)
      );
      const enBase = base.filter((x) => x.libelle).map((x) => ({ libelle: x.libelle, tva: taux(x, d) }));
      assert.deepEqual(enBase, attendu, `${quoi} : la base ne porte pas ce qu'il a écrit`);
      const aLEcran = (await lignesALEcran(page)).filter((x) => x.libelle).map((x) => ({ libelle: x.libelle, tva: String(Number(x.tva)) }));
      assert.deepEqual(aLEcran, attendu, `${quoi} : l'écran ne montre pas ce que la base porte`);
    };

    await cas("une ligne écrite, puis « Ajouter une TVA » à 10 % : la ligne reste, à 20 %, en base et à l'écran", async () => {
      await ecrire(1, "Élagage d'un tilleul", "450");
      await ajouterUneTva("10");
      await accord([{ libelle: "Élagage d'un tilleul", tva: "20" }], "après la TVA à 10 %");
    });

    await cas("une ligne dans la TVA à 10 %, puis une TVA à 5,5 % : chacune à son taux", async () => {
      await ecrire(2, "Plantation de charmilles", "200");
      await ajouterUneTva("5.5");
      await ecrire(3, "Engazonnement", "300");
      await accord(
        [
          { libelle: "Élagage d'un tilleul", tva: "20" },
          { libelle: "Plantation de charmilles", tva: "10" },
          { libelle: "Engazonnement", tva: "5.5" },
        ],
        "trois TVA"
      );
    });

    await cas("la TVA à 10 % changée en 5,5 % : les deux se rejoignent, aucune ligne perdue", async () => {
      await changerLaTva("10", "5,5");
      await accord(
        [
          { libelle: "Élagage d'un tilleul", tva: "20" },
          { libelle: "Plantation de charmilles", tva: "5.5" },
          { libelle: "Engazonnement", tva: "5.5" },
        ],
        "10 changé en 5,5"
      );
    });

    await cas("la TVA à 5,5 % ramenée à 20 % : tout revient au taux du devis, SANS taux écrit en dur", async () => {
      await changerLaTva("5.5", "20");
      const base = await quand(
        () => lignesEnBase(chantierId),
        (l) => l.filter((x) => x.libelle).every((x) => x.taux === null)
      );
      assert.deepEqual(
        base.filter((x) => x.libelle).map((x) => x.taux),
        [null, null, null],
        "une ligne garde « 20 » en dur : elle ne suivra plus le taux du devis"
      );
      await accord(
        [
          { libelle: "Élagage d'un tilleul", tva: "20" },
          { libelle: "Plantation de charmilles", tva: "20" },
          { libelle: "Engazonnement", tva: "20" },
        ],
        "5,5 ramené à 20"
      );
    });

    await cas("le taux du devis passé à 10 % : TOUTES ses lignes le suivent, totaux compris", async () => {
      const champ = page.locator('input[aria-label="Taux de TVA"]');
      await champ.click();
      await champ.fill("10");
      await page.getByLabel("Description 1").click();
      await quand(duDevis, (t) => t === "10.00");
      const corps = (await page.locator("body").innerText()).replace(/\s+/g, " ");
      assert.ok(!/Sous-total HT/.test(corps), "une seconde TVA est restée ouverte sous le taux du devis");
      // 450 + 200 + 300 = 950 HT, 95 de TVA, 1 045 TTC.
      const devis = (
        await quand(
          async () =>
            (await pool.query(`SELECT total_ht::text AS ht, total_tva::text AS tva FROM devis WHERE chantier_id = $1 ORDER BY numero_version DESC LIMIT 1`, [
              chantierId,
            ])).rows[0] as { ht: string; tva: string },
          (d) => d.tva === "95.00"
        )
      );
      assert.deepEqual(devis, { ht: "950.00", tva: "95.00" }, "les totaux enregistrés ne suivent pas le taux du devis");
      assert.match(corps, /1\s?045,00\s?€/, "le total TTC à l'écran n'est pas 1 045 €");
    });

    await cas("une TVA à 5,5 % ajoutée puis RETIRÉE : sa ligne revient au taux du devis, elle ne disparaît pas", async () => {
      await ajouterUneTva("5.5");
      await ecrire(4, "Paillage", "80");
      await accord(
        [
          { libelle: "Élagage d'un tilleul", tva: "10" },
          { libelle: "Plantation de charmilles", tva: "10" },
          { libelle: "Engazonnement", tva: "10" },
          { libelle: "Paillage", tva: "5.5" },
        ],
        "TVA 5,5 avec sa ligne"
      );
      await page.getByRole("button", { name: "Retirer la TVA à 5,5 %" }).click();
      await accord(
        [
          { libelle: "Élagage d'un tilleul", tva: "10" },
          { libelle: "Plantation de charmilles", tva: "10" },
          { libelle: "Engazonnement", tva: "10" },
          { libelle: "Paillage", tva: "10" },
        ],
        "TVA 5,5 retirée"
      );
    });

    await cas("au rechargement, l'écran redit exactement la base", async () => {
      await page.reload({ waitUntil: "networkidle" });
      await accord(
        [
          { libelle: "Élagage d'un tilleul", tva: "10" },
          { libelle: "Plantation de charmilles", tva: "10" },
          { libelle: "Engazonnement", tva: "10" },
          { libelle: "Paillage", tva: "10" },
        ],
        "rechargé"
      );
    });

    // ── II. LA MAIN D'ŒUVRE DE SES PARTENAIRES ───────────────────────────────
    const texte = async (sel: string) => ((await page.locator(sel).first().textContent()) ?? "").replace(/\s+/g, " ").trim();
    const lignesMO = async () => (await lignesEnBase(chantierId)).filter((l) => l.mo);
    const ouvrirLePartenaire = async (prixId: string) => {
      await page.locator('[data-atlas="poser-main-doeuvre"]').first().click();
      await page.locator('[data-atlas="feuille-mo"]').waitFor();
      await page.click('[data-atlas="mo-partenaires"]');
      await page.click(`[data-atlas="mo-prix-${prixId}"]`);
      await page.locator('[data-atlas="mo-marge"]').waitFor();
      // Son partenaire seul : son équipe, réglée à côté depuis le 25 décembre
      // 2026, s'additionnerait (`mainDoeuvreAdditionnee`).
      await page.click('[data-atlas="mo-sans-equipe"]');
    };
    const regler = async (repere: string, voulu: string) => {
      for (let essai = 0; essai < 40; essai++) {
        const lu = await texte(`[data-atlas="${repere}"]`);
        if (lu === voulu) return;
        const n = lu.startsWith("½") ? 0.5 : Number(lu.replace(/\D.*$/, "")) || 0;
        const cible = Number(voulu.replace(/\D.*$/, "")) || 0.5;
        await page.click(`[data-atlas="${repere}-${n < cible ? "plus" : "moins"}"]`);
      }
      throw new Error(`${repere} n'arrive pas à « ${voulu} »`);
    };

    await cas("son partenaire sans marge enregistrée : la case l'attend, la ligne n'est jamais à 0 €", async () => {
      await ouvrirLePartenaire(prixArbres);
      assert.equal(await page.locator('[data-atlas="mo-marge"]').inputValue(), "", "une marge a été inventée");
      assert.equal(await page.locator('[data-atlas="mo-marge"]').getAttribute("placeholder"), "à donner");
      assert.equal(await texte('[data-atlas="mo-total"]'), "à chiffrer");
    });

    await cas("il tape sa marge, 20 % : 1 jour × 350 €, plus 20 %, soit 420 €", async () => {
      await page.fill('[data-atlas="mo-marge"]', "20");
      assert.equal(await texte('[data-atlas="mo-calcul"]'), "1 jour × 350 €, plus 20 %");
      assert.match(await texte('[data-atlas="mo-total"]'), /^420,00 €/);
    });

    await cas("ses gars, comme les siens : 2 hommes × 2 jours, posés en 4 jours à 420 €", async () => {
      await regler("mo-hommes", "2");
      await regler("mo-duree", "2 jours");
      assert.equal(await texte('[data-atlas="mo-calcul"]'), "2 hommes × 2 jours × 350 €, plus 20 %");
      assert.match(await texte('[data-atlas="mo-total"]'), /^1 680,00 €/);
      await page.click('[data-atlas="mo-valider"]');
      const [l] = await quand(lignesMO, (x) => x.length >= 1);
      assert.ok(l, "la main d'œuvre du partenaire n'est pas en base");
      assert.deepEqual(
        { libelle: l.libelle, quantite: Number(l.quantite), unite: l.unite, prix: Number(l.prix), montant: Number(l.montant), aChiffrer: l.aChiffrer },
        { libelle: "Main d’œuvre", quantite: 4, unite: "jour", prix: 420, montant: 1680, aChiffrer: false }
      );
    });

    await cas("rechargé : la ligne est là, à 420 €, et le total HT la compte", async () => {
      await page.reload({ waitUntil: "networkidle" });
      const corps = (await page.locator("body").innerText()).replace(/\s+/g, " ");
      // 950 + 80 + 1 680 = 2 710 HT.
      assert.match(corps, /Total HT 2\s?710,00\s?€/, "le total HT n'a pas compté la main d'œuvre du partenaire");
      assert.ok(!/attend son prix/.test(corps), "le devis dit encore qu'une main d'œuvre attend son prix");
    });

    await cas("une marge qui ne se lit pas : la phrase le dit, et le bouton ne pose rien", async () => {
      await ouvrirLePartenaire(prixArbres);
      await page.fill('[data-atlas="mo-marge"]', "vingt");
      assert.ok((await texte('[data-atlas="mo-calcul"]')).includes("Tapez la marge en pour cent : 30 pour 30 %."));
      assert.equal(await page.locator('[data-atlas="mo-valider"]').isDisabled(), true, "le bouton poserait une ligne sans prix lisible");
    });

    await cas("0 % : il le vend à son prix, 350 €, et la feuille dit « sans marge »", async () => {
      await page.fill('[data-atlas="mo-marge"]', "0");
      const calcul = await texte('[data-atlas="mo-calcul"]');
      assert.ok(calcul.includes("1 jour × 350 €, sans marge") && calcul.includes("Déjà sur votre ligne"), calcul);
      // 1 680 € déjà sur sa ligne, + 350 € : 2 030 € sur 5 jours, 406 € le jour.
      assert.match(await texte('[data-atlas="mo-total"]'), /^2 030,00 €/);
    });

    await cas("la case vidée : une main d'œuvre à chiffrer ne s'additionne pas à sa ligne chiffrée, et le dit", async () => {
      await page.fill('[data-atlas="mo-marge"]', "");
      assert.match(await texte('[data-atlas="mo-calcul"]'), /à chiffrer ne s’additionne pas/);
      assert.equal(await texte('[data-atlas="mo-total"]'), "à chiffrer");
      assert.equal(await page.locator('[data-atlas="mo-valider"]').isDisabled(), true, "une main d'œuvre sans prix s'ajoute à sa ligne");
      await page.getByRole("button", { name: "Annuler", exact: true }).click();
      assert.equal((await lignesMO()).length, 1, "une ligne a bougé");
    });

    await cas("sa marge à lui, 10 %, se reprend dans la case ; à l'heure, 3 hommes × 6,5 heures", async () => {
      await ouvrirLePartenaire(prixDurand);
      assert.equal(await page.locator('[data-atlas="mo-marge"]').inputValue(), "10", "la marge de sa fiche n'est pas reprise");
      await page.fill('[data-atlas="mo-quantite"]', "6,5");
      await regler("mo-hommes", "3");
      assert.ok((await texte('[data-atlas="mo-calcul"]')).includes("3 hommes × 6,5 heures × 60 €, plus 10 %"));
      // 3 × 6,5 = 19,5 heures × 66 € = 1 287 €, + 1 680 € déjà sur sa ligne.
      assert.match(await texte('[data-atlas="mo-total"]'), /^2 967,00 €/);
      await page.click('[data-atlas="mo-valider"]');
      // Des heures mêlées à des jours : une seule ligne, 1 forfait au total exact.
      const l = await quand(lignesMO, (x) => x.length === 1 && Number(x[0].montant) === 2967);
      assert.deepEqual(
        l.map((x) => ({ quantite: Number(x.quantite), unite: x.unite, montant: Number(x.montant) })),
        [{ quantite: 1, unite: "forfait", montant: 2967 }]
      );
    });

    await cas("au m², les bras ne comptent pas : aucun compteur d'hommes", async () => {
      await ouvrirLePartenaire(prixPaves);
      assert.equal(await page.locator('[data-atlas="mo-hommes"]').count(), 0, "un compteur d'hommes sur un prix au m²");
      await page.getByRole("button", { name: "Annuler", exact: true }).click();
    });

    await cas("dans une TVA à 5,5 %, la main d'œuvre d'un partenaire y reste, et sa case vidée la pose À CHIFFRER, jamais au prix d'achat", async () => {
      await ajouterUneTva("5.5");
      await page.locator('[data-atlas="poser-main-doeuvre"]').last().click();
      await page.locator('[data-atlas="feuille-mo"]').waitFor();
      await page.click('[data-atlas="mo-partenaires"]');
      await page.click(`[data-atlas="mo-prix-${prixArbres}"]`);
      await page.click('[data-atlas="mo-sans-equipe"]');
      await page.fill('[data-atlas="mo-marge"]', "");
      assert.equal(await texte('[data-atlas="mo-total"]'), "à chiffrer");
      await page.click('[data-atlas="mo-valider"]');
      // Une autre TVA, une autre ligne : celle de 10 % ne la reçoit pas.
      const l = await quand(lignesMO, (x) => x.length >= 2);
      const aCinq = l.find((x) => x.taux === "5.50");
      assert.ok(aCinq, `la main d'œuvre est partie à un autre taux : ${JSON.stringify(l.map((x) => x.taux))}`);
      assert.deepEqual({ aChiffrer: aCinq.aChiffrer, montant: Number(aCinq.montant) }, { aChiffrer: true, montant: 0 });
      assert.equal(Number(l.find((x) => x.taux !== "5.50")?.montant), 2967, "la ligne de 10 % a bougé");
      // **Sa capture du 30 décembre 2026** : la ligne vide que « Ajouter une
      // TVA » ouvre se remplit, elle ne reste pas entre la bande et la main
      // d'œuvre. En base comme à l'écran, la TVA à 5,5 % porte UNE ligne.
      const aCinqEnBase = (await lignesEnBase(chantierId)).filter((x) => x.taux === "5.50");
      assert.deepEqual(aCinqEnBase.map((x) => x.mo), [true], `une ligne vide est restée à 5,5 % : ${JSON.stringify(aCinqEnBase)}`);
      const aCinqALEcran = (await lignesALEcran(page)).filter((x) => x.tva === "5.50");
      assert.deepEqual(aCinqALEcran.map((x) => x.libelle), ["Main d’œuvre"], `à l'écran, sous 5,5 % : ${JSON.stringify(aCinqALEcran)}`);
    });

    // ── III. SON CAS DU 16 DÉCEMBRE, À SES CHIFFRES ─────────────────────────
    // *« quand je fais 2 jours, 2 hommes avec le prix de mes partenaires, ça
    // doit s'afficher. Si le prix de mes partenaires c'est 350, c'est 350
    // 2 fois, et ensuite le résultat fois 2. Et si à ça j'ajoute une journée,
    // un homme de ma main d'œuvre, il faut aussi l'ajouter. »* Le total HT se
    // lit à l'écran avant et après chaque geste : c'est ce qu'il regarde.
    const totalHtALEcran = async () => {
      const corps = (await page.locator("body").innerText()).replace(/\s+/g, "");
      const m = corps.match(/TotalHT([\d.]+,\d{2})€/);
      return m ? Number(m[1].replace(/\./g, "").replace(",", ".")) : null;
    };
    let totalAvant = 0;
    // **Ce qu'il lit, pas ce que la page contient** : le calcul et le total
    // doivent être à SON écran, sans rien dessus. La feuille d'un partenaire au
    // temps (sa carte, ses gars, la durée, la marge) est plus haute qu'un
    // téléphone, et le bouton collé au bas les recouvrait : le texte était dans
    // la page, et `textContent` le lisait très bien.
    const aSonEcran = (repere: string) =>
      page.evaluate((sel) => {
        const el = document.querySelector(sel);
        if (!el) return "absent";
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return "une boîte de zéro pixel, rien à mesurer";
        const x = r.left + r.width / 2;
        const y = r.top + r.height / 2;
        if (y < 0 || y > window.innerHeight) return `hors de l'écran (${Math.round(y)} pour ${window.innerHeight})`;
        const dessus = document.elementFromPoint(x, y);
        return dessus && (dessus === el || el.contains(dessus))
          ? "visible"
          : `caché sous « ${(dessus?.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 40)} »`;
      }, `[data-atlas="${repere}"]`);

    await cas("son cas : 350 € la journée, 2 jours, 2 hommes, sans marge : 350 × 2 × 2 = 1 400 €", async () => {
      totalAvant = (await totalHtALEcran()) ?? NaN;
      assert.ok(Number.isFinite(totalAvant), "le total HT ne se lit pas à l'écran");
      await ouvrirLePartenaire(prixArbres);
      await page.fill('[data-atlas="mo-marge"]', "0");
      await regler("mo-hommes", "2");
      await regler("mo-duree", "2 jours");
      assert.ok((await texte('[data-atlas="mo-calcul"]')).includes("2 hommes × 2 jours × 350 €, sans marge"));
      // 1 400 €, + 2 967 € déjà sur sa ligne.
      assert.match(await texte('[data-atlas="mo-total"]'), /^4 367,00 €/);
      assert.equal(await aSonEcran("mo-calcul"), "visible", "le calcul n'est pas à son écran");
      assert.equal(await aSonEcran("mo-total"), "visible", "le total n'est pas à son écran");
      mkdirSync(CAPTURES, { recursive: true });
      await page.screenshot({ path: path.join(CAPTURES, "mo-partenaire-2-hommes-2-jours.png") });
      await page.click('[data-atlas="mo-valider"]');
      const aDix = async () => (await lignesMO()).filter((x) => x.taux !== "5.50");
      const l = await quand(aDix, (x) => Number(x[0]?.montant) === 4367);
      assert.deepEqual(
        l.map((x) => ({ quantite: Number(x.quantite), unite: x.unite, montant: Number(x.montant) })),
        [{ quantite: 1, unite: "forfait", montant: 4367 }],
        "la main d'œuvre du partenaire n'est pas sur sa seule ligne"
      );
      const apres = await quand(totalHtALEcran, (t) => t === totalAvant + 1400);
      assert.equal(apres, totalAvant + 1400, `le total HT n'a pas pris les 1 400 € (avant ${totalAvant}, après ${apres})`);
    });

    await cas("puis 1 jour, 1 homme de son équipe à 300 € : il S'AJOUTE à la même ligne, et le total compte les deux", async () => {
      await page.locator('[data-atlas="poser-main-doeuvre"]').first().click();
      await page.locator('[data-atlas="feuille-mo"]').waitFor();
      await regler("mo-hommes", "1");
      await regler("mo-duree", "1 journée");
      await page.fill('[data-atlas="mo-tarif"]', "300");
      assert.ok((await texte('[data-atlas="mo-calcul"]')).includes("1 homme × 1 journée × 300 €"));
      assert.match(await texte('[data-atlas="mo-total"]'), /^4 667,00 €/);
      await page.click('[data-atlas="mo-valider"]');
      // Sa demande du 25 décembre 2026 : tout sur une seule ligne Main d'œuvre.
      const aDix = async () => (await lignesMO()).filter((x) => x.taux !== "5.50");
      const l = await quand(aDix, (x) => Number(x[0]?.montant) === 4667);
      assert.deepEqual(
        l.map((x) => ({ quantite: Number(x.quantite), unite: x.unite, montant: Number(x.montant) })),
        [{ quantite: 1, unite: "forfait", montant: 4667 }],
        "son équipe n'est pas additionnée sur la même ligne"
      );
      const apres = await quand(totalHtALEcran, (t) => t === totalAvant + 1700);
      assert.equal(apres, totalAvant + 1700, `le total HT ne compte pas les deux (avant ${totalAvant}, après ${apres}, attendu + 1 700)`);
      await page.screenshot({ path: path.join(CAPTURES, "mo-partenaire-et-son-equipe.png"), fullPage: true });
    });

    await cas("rechargé : sa ligne les porte toutes deux, et le total HT les compte", async () => {
      await page.reload({ waitUntil: "networkidle" });
      assert.equal(await totalHtALEcran(), totalAvant + 1700, "après rechargement, le total HT a perdu une des deux mains d'œuvre");
    });

    await cas("aucune erreur dans la page, du premier geste au dernier", async () => {
      assert.deepEqual(erreurs, []);
    });
  } finally {
    await navigateur.close();
    await pool.query(`DELETE FROM prix_achat WHERE id = ANY($1)`, [[prixArbres, prixDurand, prixPaves]]);
    await pool.query(`DELETE FROM societes_achat WHERE id = ANY($1)`, [[idArbres, idDurand, idPaves]]);
    await pool.query(`UPDATE marges_achat SET main_oeuvre = $2 WHERE entreprise_id = $1`, [ent, margeAvant?.main_oeuvre ?? null]);
    await pool.end();
  }

  if (echecs > 0) {
    console.error(`\n✗ ${echecs} cas en échec`);
    process.exit(1);
  }
  console.log("\n✓ Le devis garde chaque ligne à sa TVA, et la main d'œuvre de ses partenaires se chiffre.");
}

main().catch(async (e) => {
  console.error(e);
  await pool.end().catch(() => {});
  process.exit(1);
});
