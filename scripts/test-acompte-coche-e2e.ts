/**
 * ─── L'ACOMPTE SE COCHE, PAR SON DOIGT ────────────────────────────────────
 *
 * Sa demande du 17 décembre 2026 : *« il faudrait que l'acompte soit décoché
 * par défaut ! mais facilement recochable »*, puis la feuille A de sa planche
 * (`appli/soignee/facture-acompte-a-cocher.html`), choisie le 19 décembre :
 * *« Très bien code ça »*.
 *
 * **On entre par sa porte** (`CLAUDE.md` §5 quater) : l'écran de la facture,
 * sur son iPhone, au doigt. Le rond vide, la feuille et ses quatre tuiles, le
 * rond plein qui décoche ; ce qui est vérifié est en base (le montant, le
 * moyen touché, l'acompte que le règlement EST) et dans le net à payer. La
 * facture d'un devis à deux acomptes se monte par les dépôts, sous le compte
 * de démonstration.
 *
 * Puis la banque : *« si un virement a été reçu que l'appli capte que c'est
 * sur ce devis, une fois que l'utilisateur l'a accepté il se remet
 * automatiquement »*. La carte de l'accueil, son « Oui », et la facture qui
 * naît avec l'acompte coché.
 *
 * Et « Facture acquittée » sur une facture partie : la même feuille, sa
 * réponse du 19 décembre 2026, *« oui même tuile »* ; puis avant l'envoi,
 * *« met les 4 tuiles ici aussi »* (20 décembre 2026).
 */
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { eq } from "drizzle-orm";
import type { Page } from "playwright";
import { lancerNavigateur, ECRAN_DU_PATRON } from "./e2e-browser";
import { pool, db } from "../src/server/db/client";
import { users, membresEntreprise } from "../src/server/db/schema";
import * as clientsRepo from "../src/server/repositories/clients";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as devisRepo from "../src/server/repositories/devis";
import * as prixRepo from "../src/server/repositories/lignes-prix";
import { emettreFacture, terminerChantier } from "../src/server/repositories/factures";
import { cocherAcompte, reglementsRecus, retirerReglementRecu } from "../src/server/repositories/paiements-facture";
import { ajouterVirements } from "../src/server/repositories/banque";
import { jourIso, jourNumerique } from "../src/lib/jour";
import { ADRESSE } from "./_adresse";

const BASE = ADRESSE;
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

// Les montants portent une espace fine (U+202F) et une insécable (U+00A0) : on les ramène à l'espace.
const lisible = (t: string) => t.replace(/[\u202f\u00a0]/g, " ");

/**
 * Un devis PARTI à deux acomptes, 30 % à la signature et 50 % cumulés à
 * mi-parcours, sur une ligne de `ht` € HT à 20 %.
 */
async function devisADeuxAcomptes(nom: string, clientNom: string, ht: string) {
  const [demo] = await db.select().from(users).where(eq(users.email, "demo@atlas.local")).limit(1);
  if (!demo) throw new Error("le compte de démonstration est absent : la base n'est pas amorcée");
  const [m] = await db
    .select({ e: membresEntreprise.entrepriseId })
    .from(membresEntreprise)
    .where(eq(membresEntreprise.utilisateurId, demo.id))
    .limit(1);
  const ctx = { utilisateurId: demo.id, entrepriseId: m!.e };
  const client = await clientsRepo.creerClient(ctx, { nom: clientNom, telephone: "06 79 98 45 14" });
  const chantier = await chantiersRepo.creerChantier(ctx, { nom, clientId: client.id, adresseChantier: "10 rue des Lilas, Nantes" });
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Taille de la haie", ht, { quantite: "1", prixUnitaire: ht, tauxTva: "20.00" });
  const devis = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
  // Autant d'appuis sur « Ajouter un acompte » qu'il faut pour en avoir deux :
  // le premier dépend du réglage de l'entreprise, que la suite ne touche pas.
  for (let i = 0; i < 3 && (await devisRepo.getPromesseDuDevis(ctx, devis.id)).acomptes.length < 2; i++) {
    const pose = await devisRepo.poserAcompteSuivant(ctx, devis.id);
    if (!pose.ok) throw new Error(`Montage : acompte refusé (${pose.raison}).`);
  }
  const promesse = await devisRepo.getPromesseDuDevis(ctx, devis.id);
  assert.deepEqual(promesse.acomptes.map((a) => [a.rang, Number(a.tauxCumule)]), [[1, 30], [2, 50]], "Montage : les acomptes du devis");
  await devisRepo.envoyerDevis(ctx, devis.id);
  const parti = await devisRepo.devisQuiFaitFoi(ctx, chantier.id);
  assert.ok(parti, "Montage : le devis n'est pas parti");
  return { ctx, chantierId: chantier.id, numeroDevis: parti.numeroCommercial };
}

/**
 * La facture d'un devis PARTI, en brouillon : 1 000 € HT à 20 %, soit
 * 1 200 € TTC ; 30 % à la signature (360 €), 50 % cumulés à mi-parcours
 * (240 €).
 */
async function factureADeuxAcomptes(nom: string) {
  const { ctx, chantierId } = await devisADeuxAcomptes(nom, `Client ${nom}`, "1000.00");
  const facture = await terminerChantier(ctx, chantierId);
  return { ctx, chantierId, factureId: facture.id };
}

/** Huit lettres au hasard : le nom que seul ce passage porte (le rapprochement ne lit pas les chiffres). */
const motAuHasard = () => Array.from({ length: 8 }, () => String.fromCharCode(65 + Math.floor(Math.random() * 26))).join("");

async function main() {
  mkdirSync(CAPTURES, { recursive: true });
  const { ctx, chantierId, factureId } = await factureADeuxAcomptes(`Acompte coché ${Date.now()}`);
  const reglementsDe = async (id: string) =>
    (
      await pool.query<{ rang: number | null; montant: string; moyen: string; date: string }>(
        `SELECT acompte_rang AS rang, montant::text AS montant, moyen, date_paiement::text AS date
           FROM paiements_facture WHERE facture_id = $1 ORDER BY acompte_rang NULLS LAST, created_at`,
        [id]
      )
    ).rows;
  const enBase = () => reglementsDe(factureId);

  // Le virement d'un acompte, sur un devis parti dont la facture n'existe pas
  // encore. 1 910 € HT, 2 292 € TTC : 687,60 € à la signature, un montant
  // qu'aucune facture de la base ne doit attendre (la facture passe avant).
  const MOT = motAuHasard();
  const parLaBanque = await devisADeuxAcomptes(`Acompte par la banque ${Date.now()}`, `Grospiron ${MOT.charAt(0)}${MOT.slice(1).toLowerCase()}`, "1910.00");
  assert.equal(
    await ajouterVirements(parLaBanque.ctx, [
      { cle: `e2e:${MOT}`, date: jourIso(new Date()), montant: "687.60", payeur: `MME ${MOT}`, libelle: `VIR SEPA MME ${MOT}` },
    ]),
    1,
    "Montage : le virement n'a pas été rangé"
  );

  const navigateur = await lancerNavigateur();
  const telephone = await navigateur.newContext({ ...ECRAN_DU_PATRON });
  const page = await telephone.newPage();
  const net = async (p: Page) => lisible(await p.locator('[data-atlas="net-a-payer"]').innerText());
  const ligneDe = (p: Page, nom: string) =>
    p.locator('[data-atlas="reglement-recu"], [data-atlas="acompte-a-cocher"]').filter({ hasText: nom });
  const rondDe = (p: Page, nom: string) => ligneDe(p, nom).locator('[data-atlas="rond-acompte"]');
  /** Le rond touché, puis la tuile ; la feuille se referme sur la réponse du serveur. */
  const cocher = async (p: Page, nom: string, moyen: string) => {
    await rondDe(p, nom).tap();
    await p.waitForSelector('[data-atlas="feuille-du-moyen"]', { timeout: 10_000 });
    await p.locator(`[data-atlas="tuile-moyen"][data-moyen="${moyen}"]`).tap();
    await p.waitForSelector('[data-atlas="feuille-du-moyen"]', { state: "detached", timeout: 15_000 });
  };

  try {
    await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
    await page.fill('input[name="email"]', "demo@atlas.local");
    await page.fill('input[name="password"]', "demo1234");
    await page.click('button[type="submit"]');
    await page.waitForURL(`${BASE}/`, { timeout: 30_000 });
    await page.goto(`${BASE}/chantiers/${chantierId}/facture`, { waitUntil: "networkidle" });
    await page.waitForSelector('[data-atlas="reglements-recus"]', { timeout: 30_000 });

    await cas("les deux acomptes du devis arrivent DÉCOCHÉS, avec leur moment et leur montant ; le net est entier", async () => {
      const lignes = page.locator('[data-atlas="acompte-a-cocher"]');
      assert.equal(await lignes.count(), 2, "les acomptes du devis ne se proposent pas");
      const textes = (await lignes.allInnerTexts()).map((t) => lisible(t).replace(/\s+/g, " ").trim());
      assert.deepEqual(textes, ["Acompte 30 % à la signature 360,00 €", "Acompte 50 % à mi-parcours 240,00 €"]);
      for (const nom of ["Acompte 30 %", "Acompte 50 %"]) {
        assert.equal(await rondDe(page, nom).getAttribute("aria-checked"), "false", `${nom} n'arrive pas décoché`);
      }
      assert.equal(await net(page), "1 200,00 €");
      assert.deepEqual(await enBase(), []);
    });

    await cas("le rond ouvre la feuille : le nom, le montant reçu aujourd'hui, quatre tuiles larges ; « Annuler » ne note rien", async () => {
      await rondDe(page, "Acompte 30 %").tap();
      const feuille = page.locator('[data-atlas="feuille-du-moyen"]');
      await feuille.waitFor({ timeout: 10_000 });
      const texte = lisible(await feuille.innerText());
      assert.ok(texte.includes("Acompte 30 %") && texte.includes("360,00 €, reçu aujourd’hui"), `la feuille dit : ${texte}`);
      const tuiles = feuille.locator('[data-atlas="tuile-moyen"]');
      assert.deepEqual((await tuiles.allInnerTexts()).map((t) => t.trim()), ["Chèque", "Virement", "Espèces", "Carte"]);
      for (let i = 0; i < 4; i++) {
        const b = (await tuiles.nth(i).boundingBox())!;
        assert.ok(b.height >= 88 && b.width >= 140, `une tuile trop petite pour un doigt : ${JSON.stringify(b)}`);
      }
      const deborde = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(deborde <= 0, `la feuille déborde de l'écran de ${deborde} px`);
      await page.screenshot({ path: `${CAPTURES}/acompte-feuille-du-moyen.png` });
      await feuille.getByRole("button", { name: "Annuler" }).tap();
      await feuille.waitFor({ state: "detached", timeout: 10_000 });
      assert.deepEqual(await enBase(), [], "« Annuler » a noté l'acompte");
      assert.equal(await net(page), "1 200,00 €");
    });

    await cas("une tuile touchée coche l'acompte : le rond plein, le net baisse, la base a le moyen TOUCHÉ", async () => {
      await cocher(page, "Acompte 30 %", "virement");
      assert.equal(await rondDe(page, "Acompte 30 %").getAttribute("aria-checked"), "true");
      assert.equal(await net(page), "840,00 €");
      assert.deepEqual(await enBase(), [{ rang: 1, montant: "360.00", moyen: "virement", date: jourIso(new Date()) }]);
      await page.reload({ waitUntil: "networkidle" });
      assert.equal(await rondDe(page, "Acompte 30 %").getAttribute("aria-checked"), "true", "rechargée, la facture a perdu la coche");
      await page.locator('[data-atlas="net-a-payer"]').scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${CAPTURES}/acompte-coche.png` });
    });

    await cas("le premier décoché quand le second est coché : le second garde SON nom et son montant", async () => {
      await cocher(page, "Acompte 50 %", "especes");
      await rondDe(page, "Acompte 30 %").tap();
      await page.waitForFunction(() => document.querySelectorAll('[data-atlas="acompte-a-cocher"]').length === 1, null, { timeout: 15_000 });
      assert.equal(await rondDe(page, "Acompte 30 %").getAttribute("aria-checked"), "false");
      assert.equal(await rondDe(page, "Acompte 50 %").getAttribute("aria-checked"), "true");
      assert.equal(await net(page), "960,00 €");
      assert.deepEqual(await enBase(), [{ rang: 2, montant: "240.00", moyen: "especes", date: jourIso(new Date()) }]);
    });

    await cas("un refus reste dans la feuille, avec ses mots ; « Annuler » l'emporte avec elle", async () => {
      // Coché ailleurs pendant que l'écran était ouvert (un autre téléphone,
      // la banque) : le rond de cet écran est en retard, le serveur refuse.
      const ailleurs = await cocherAcompte(ctx, factureId, 1, "cheque", jourIso(new Date()));
      assert.ok(ailleurs.ok, JSON.stringify(ailleurs));
      await rondDe(page, "Acompte 30 %").tap();
      const feuille = page.locator('[data-atlas="feuille-du-moyen"]');
      await feuille.waitFor({ timeout: 10_000 });
      await feuille.locator('[data-atlas="tuile-moyen"][data-moyen="virement"]').tap();
      await feuille.getByRole("alert").waitFor({ timeout: 15_000 });
      assert.equal(lisible(await feuille.getByRole("alert").innerText()), "Cet acompte est déjà coché.");
      assert.equal(await page.locator('[data-atlas="refus-reglement"]').count(), 0, "le refus est écrit deux fois, sous la feuille aussi");
      assert.equal(
        await feuille.locator('[data-atlas="tuile-moyen"][data-moyen="virement"]').getAttribute("aria-pressed"),
        "false",
        "la tuile refusée reste pleine : il croirait le virement noté"
      );
      await page.screenshot({ path: `${CAPTURES}/acompte-refus-dans-la-feuille.png`, animations: "disabled" });
      await feuille.getByRole("button", { name: "Annuler" }).tap();
      await feuille.waitFor({ state: "detached", timeout: 10_000 });
      assert.equal(await page.locator('[data-atlas="refus-reglement"]').count(), 0, "le refus est resté sous la feuille refermée");
      // Rendu à l'état d'avant : le cas suivant part du premier décoché.
      const [premier] = (await reglementsRecus(ctx, factureId)).filter((g) => g.acompteRang === 1);
      assert.ok((await retirerReglementRecu(ctx, premier.id)).ok);
      await page.reload({ waitUntil: "networkidle" });
    });

    await cas("là où il remplit, « Règlement reçu » propose ce qui reste, l'acompte décoché mis à part", async () => {
      await page.goto(`${BASE}/chantiers/${chantierId}/facture/travaux-supplementaires`, { waitUntil: "networkidle" });
      await page.waitForSelector('[data-atlas="poser-reglement"]', { timeout: 30_000 });
      assert.equal(await rondDe(page, "Acompte 30 %").getAttribute("aria-checked"), "false", "le rond manque là où il remplit");
      // Le moyen se touche : un appui sur « Règlement reçu » posait « Chèque » d'office.
      await page.locator('[data-atlas="poser-reglement"]').tap();
      await page.waitForSelector('[data-atlas="feuille-du-moyen"]', { timeout: 15_000 });
      assert.equal((await enBase()).length, 1, "un règlement est noté avant qu'il ait dit comment");
      await page.locator('[data-atlas="tuile-moyen"][data-moyen="carte"]').tap();
      await page.waitForFunction(() => document.querySelectorAll('[data-atlas="reglement-recu"]').length === 2, null, { timeout: 15_000 });
      // 1 200 € moins 240 € reçus, moins les 360 € de l'acompte encore à cocher.
      assert.deepEqual(await enBase(), [
        { rang: 2, montant: "240.00", moyen: "especes", date: jourIso(new Date()) },
        { rang: null, montant: "600.00", moyen: "carte", date: jourIso(new Date()) },
      ]);
      assert.equal(await page.locator('[data-atlas="acompte-a-cocher"]').count(), 1, "l'acompte décoché a disparu");
    });

    await cas("la banque : la carte de l'accueil reconnaît l'acompte, « Oui » le note sur son chantier, la facture naît avec lui coché", async () => {
      await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
      // La carte se vise par la ligne de la banque, qui reste après la réponse ;
      // la question, elle, cède sa place au message.
      const carte = page.locator('[data-atlas="carte-virement"]').filter({ hasText: `VIR SEPA MME ${MOT}` });
      // L'accueil ne montre qu'une carte, les autres sous « N autres devis à regarder ».
      if ((await carte.count()) === 0) await page.getByRole("button", { name: /devis à regarder/ }).tap();
      await carte.waitFor({ timeout: 15_000 });
      const texte = lisible(await carte.innerText());
      for (const attendu of [
        "Virement reçu",
        `MME ${MOT}`,
        "687,60 €",
        `VIR SEPA MME ${MOT}.`,
        "Pas de numéro sur le virement, mais le montant et le nom correspondent.",
      ]) {
        assert.ok(texte.includes(attendu), `la carte ne dit pas « ${attendu} » : ${texte}`);
      }
      // Sa planche du 19 décembre 2026 : le devis se nomme par son client.
      assert.match(texte, new RegExp(`C'est l'acompte 30 % du devis de \\S+ Grospiron ${MOT.charAt(0)}${MOT.slice(1).toLowerCase()} \\?`));
      await carte.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${CAPTURES}/acompte-carte-de-la-banque.png` });
      await carte.locator('[data-atlas="oui-virement"]').tap();
      const fait = carte.locator('[data-atlas="virement-repondu"]');
      await fait.waitFor({ timeout: 15_000 });
      // « VIR » : la banque dit le virement, le « oui » ne le demande pas.
      assert.match(
        lisible(await fait.locator("p").first().innerText()),
        new RegExp(`^Noté en virement le \\d+ \\S+, sur le chantier de \\S+ Grospiron ${MOT.charAt(0)}${MOT.slice(1).toLowerCase()}\\.$`)
      );
      await page.screenshot({ path: `${CAPTURES}/acompte-recu-par-la-banque.png` });
      const lien = async () =>
        (
          await pool.query<{ etat: string; facture: string | null; chantier: string | null; surFacture: string | null; rang: number | null; moyen: string | null }>(
            `SELECT v.etat, v.facture_id::text AS facture, p.chantier_id::text AS chantier, p.facture_id::text AS "surFacture",
                    p.acompte_rang AS rang, p.moyen
               FROM virements_recus v JOIN paiements_facture p ON p.id = v.paiement_id WHERE v.cle = $1`,
            [`e2e:${MOT}`]
          )
        ).rows;
      // Noté sur son chantier, comme « Noter un acompte » au planning : le virement pointe vers ce règlement.
      assert.deepEqual(await lien(), [{ etat: "confirme", facture: null, chantier: parLaBanque.chantierId, surFacture: null, rang: 1, moyen: "virement" }]);

      const nee = await terminerChantier(parLaBanque.ctx, parLaBanque.chantierId);
      assert.deepEqual(await lien(), [{ etat: "confirme", facture: nee.id, chantier: parLaBanque.chantierId, surFacture: nee.id, rang: 1, moyen: "virement" }]);
      await page.goto(`${BASE}/chantiers/${parLaBanque.chantierId}/facture`, { waitUntil: "networkidle" });
      await page.waitForSelector('[data-atlas="reglements-recus"]', { timeout: 30_000 });
      assert.equal(await rondDe(page, "Acompte 30 %").getAttribute("aria-checked"), "true", "la facture est née sans l'acompte de la banque");
      assert.equal(await rondDe(page, "Acompte 50 %").getAttribute("aria-checked"), "false");
      assert.equal(await net(page), "1 604,40 €");
      assert.deepEqual(await reglementsDe(nee.id), [{ rang: 1, montant: "687.60", moyen: "virement", date: jourIso(new Date()) }]);
      await page.locator('[data-atlas="net-a-payer"]').scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${CAPTURES}/acompte-coche-par-la-banque.png` });
    });

    await cas("la facture partie : « Facture acquittée » ouvre la MÊME feuille, « Solde » et le net ; la tuile note le solde avec SON moyen", async () => {
      const partie = await factureADeuxAcomptes(`Solde à la tuile ${Date.now()}`);
      await emettreFacture(partie.ctx, partie.factureId);
      await page.goto(`${BASE}/chantiers/${partie.chantierId}/facture`, { waitUntil: "networkidle" });
      await page.waitForSelector('[data-atlas="reglements-recus"]', { timeout: 30_000 });
      const interrupteur = page.locator('[data-atlas="facture-acquittee"]');
      const feuille = page.locator('[data-atlas="feuille-du-moyen"]');
      assert.equal(await net(page), "1 200,00 €");

      await interrupteur.tap();
      await feuille.waitFor({ timeout: 10_000 });
      const texte = lisible(await feuille.innerText());
      assert.ok(texte.includes("Solde") && texte.includes("1 200,00 €, reçu aujourd’hui"), `la feuille dit : ${texte}`);
      assert.deepEqual((await feuille.locator('[data-atlas="tuile-moyen"]').allInnerTexts()).map((t) => t.trim()), ["Chèque", "Virement", "Espèces", "Carte"]);
      assert.equal(await interrupteur.getAttribute("aria-checked"), "true", "l'interrupteur ne s'allume pas pendant le choix");
      await page.screenshot({ path: `${CAPTURES}/solde-feuille-du-moyen.png` });
      await feuille.getByRole("button", { name: "Annuler" }).tap();
      await feuille.waitFor({ state: "detached", timeout: 10_000 });
      assert.equal(await interrupteur.getAttribute("aria-checked"), "false", "« Annuler » laisse l'interrupteur allumé");
      assert.deepEqual(await reglementsDe(partie.factureId), [], "« Annuler » a noté le solde");

      await interrupteur.tap();
      await feuille.waitFor({ timeout: 10_000 });
      await feuille.locator('[data-atlas="tuile-moyen"][data-moyen="cheque"]').tap();
      await feuille.waitFor({ state: "detached", timeout: 15_000 });
      assert.equal(await interrupteur.getAttribute("aria-checked"), "true");
      assert.equal(await net(page), "0,00 €");
      // Le tampon s'écrit en petites capitales : innerText rend ce que l'œil lit.
      const tampon = lisible(await page.locator('[data-atlas="acquittee"]').innerText());
      assert.equal(tampon.toLowerCase(), `acquittée le ${jourNumerique(jourIso(new Date()))}`);
      assert.deepEqual(await reglementsDe(partie.factureId), [{ rang: null, montant: "1200.00", moyen: "cheque", date: jourIso(new Date()) }]);
      // Le but du geste : l'assurance du client réclame la facture acquittée.
      const envoiAcquittee = page.getByText("Envoyer la facture acquittée", { exact: true });
      await envoiAcquittee.waitFor({ timeout: 10_000 });
      await page.locator('[data-atlas="net-a-payer"]').scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${CAPTURES}/solde-note-au-cheque.png` });

      // Éteint, le solde part : la facture redevient due.
      await interrupteur.tap();
      await page.waitForFunction(() => document.querySelector('[data-atlas="facture-acquittee"]')?.getAttribute("aria-checked") === "false", null, { timeout: 15_000 });
      assert.equal(await feuille.count(), 0, "éteindre rouvre la feuille");
      assert.equal(await net(page), "1 200,00 €");
      assert.deepEqual(await reglementsDe(partie.factureId), []);
      assert.equal(await envoiAcquittee.count(), 0, "éteinte, la facture s'envoie encore acquittée");
    });

    // **Avant l'envoi aussi** — sa réponse du 20 décembre 2026 : *« 2 oui met
    // les 4 tuiles ici aussi »*. Le brouillon notait « virement » d'office, et
    // le PDF l'imprimait dans « Montants versés ».
    await cas("le brouillon : « Facture acquittée » ouvre la MÊME feuille ; la tuile touchée note le solde avec SON moyen", async () => {
      const brouillon = await factureADeuxAcomptes(`Brouillon à la tuile ${Date.now()}`);
      await page.goto(`${BASE}/chantiers/${brouillon.chantierId}/facture`, { waitUntil: "networkidle" });
      await page.waitForSelector('[data-atlas="reglements-recus"]', { timeout: 30_000 });
      const interrupteur = page.locator('[data-atlas="facture-acquittee"]');
      const feuille = page.locator('[data-atlas="feuille-du-moyen"]');
      assert.equal(await net(page), "1 200,00 €");

      await interrupteur.tap();
      await feuille.waitFor({ timeout: 10_000 });
      assert.deepEqual((await feuille.locator('[data-atlas="tuile-moyen"]').allInnerTexts()).map((t) => t.trim()), ["Chèque", "Virement", "Espèces", "Carte"]);
      assert.deepEqual(await reglementsDe(brouillon.factureId), [], "le solde est noté avant la tuile");
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${CAPTURES}/brouillon-feuille-du-solde.png` });
      await feuille.locator('[data-atlas="tuile-moyen"][data-moyen="especes"]').tap();
      await feuille.waitFor({ state: "detached", timeout: 15_000 });
      assert.equal(await interrupteur.getAttribute("aria-checked"), "true");
      assert.equal(await net(page), "0,00 €");
      assert.deepEqual(await reglementsDe(brouillon.factureId), [{ rang: null, montant: "1200.00", moyen: "especes", date: jourIso(new Date()) }]);
      await page.locator('[data-atlas="net-a-payer"]').scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${CAPTURES}/brouillon-solde-en-especes.png` });

      await interrupteur.tap();
      await page.waitForFunction(() => document.querySelector('[data-atlas="facture-acquittee"]')?.getAttribute("aria-checked") === "false", null, { timeout: 15_000 });
      assert.equal(await feuille.count(), 0, "éteindre rouvre la feuille");
      assert.deepEqual(await reglementsDe(brouillon.factureId), []);
    });
  } finally {
    await navigateur.close();
    await pool.end();
  }
  if (echecs > 0) {
    console.error(`\n✗ ${echecs} cas en échec`);
    process.exit(1);
  }
  console.log("\n✓ Sur la facture, l'acompte arrive décoché, se coche au doigt avec son moyen, se décoche, et la banque le coche.");
}

main().catch(async (e) => {
  console.error(e);
  await pool.end().catch(() => {});
  process.exit(1);
});
