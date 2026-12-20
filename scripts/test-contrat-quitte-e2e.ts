import assert from "node:assert/strict";
import { Pool } from "pg";
import { lancerNavigateur } from "./e2e-browser";
import { creerPuisFiche } from "./_creer-chantier-e2e";
import { ADRESSE } from "./_adresse";

// **UN CONTRAT COMMENCÉ PUIS QUITTÉ SE RETROUVE DANS « VOS CHANTIERS ».**
//
// Sa plainte du 29 septembre 2026 : *« lorsque j'ouvre un contrat d'entretien
// pour réaliser le devis, si je quitte, il ne s'enregistre pas dans mes
// chantiers en cours sur la page chantier »*.
//
// Deux défauts, et cette suite tient les deux par SON parcours à lui :
//   1. l'écran du contrat n'écrivait rien avant « Aperçu du PDF » ou
//      « Envoyer » : quitté, le contrat partait avec l'écran ;
//   2. l'accueil ne lisait que des chantiers : même enregistré, un brouillon
//      de contrat n'y figurait nulle part.
//
// Aucun bouton d'enregistrement n'est touché ici, et c'est le point : il n'y
// en a pas, et il n'a pas à en chercher un.

const BASE = ADRESSE;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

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

/** Le brouillon en base, relu jusqu'à ce qu'il porte la prestation (neuf secondes au plus). */
async function brouillonEnBase(clientId: string, libelle: string): Promise<string | null> {
  for (let essai = 0; essai < 30; essai++) {
    const { rows } = await pool.query(
      `SELECT id, prestations FROM contrats_entretien WHERE client_id = $1 AND statut = 'brouillon'`,
      [clientId]
    );
    const trouve = rows.find((r) => JSON.stringify(r.prestations).includes(libelle));
    if (trouve) return trouve.id as string;
    await new Promise((r) => setTimeout(r, 300));
  }
  return null;
}

async function main() {
  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({ hasTouch: true, viewport: { width: 390, height: 900 } });
  const page = await contexte.newPage();

  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 20_000 });

  // Un client à lui, neuf à chaque passage : la base n'est pas vidée entre deux.
  const nom = `Lemaire ${Date.now()}`;
  await page.goto(`${BASE}/chantiers/nouveau`, { waitUntil: "networkidle" });
  await page.fill('input[placeholder="Bernard"]', nom);
  const chantierId = await creerPuisFiche(page);
  const { rows } = await pool.query(`SELECT client_id FROM chantiers WHERE id = $1`, [chantierId]);
  const clientId = rows[0]?.client_id as string;
  assert.ok(clientId, "le chantier n'a pas de client rattaché");

  // ── Son geste : la fiche du client, « Contrat d'entretien », une prestation ──
  await page.goto(`${BASE}/clients/${clientId}`, { waitUntil: "networkidle" });
  await page.locator('[data-atlas="geste-contrat"]').click();
  await page.waitForSelector('[data-atlas="ecran-contrat-entretien"]');
  const prestation = `Tonte ${Date.now()}`;
  // Le « + » est un dessin depuis la planche du 31 octobre 2026 : le nom du
  // bouton est ce qu'il lit, « Ajouter une prestation ».
  await page.getByRole("button", { name: "Ajouter une prestation", exact: true }).click();
  await page.getByLabel("Écrire une prestation").fill(prestation);
  // **Une prestation écrite entre aussi dans sa fiche** (sa demande du
  // 29 septembre 2026, `ContratClient.tsx`) : « Ajouter » attend qu'une famille
  // de la fiche soit choisie : le patron de démonstration peut modifier sa
  // fiche, l'écran la lui demande donc toujours. C'est son geste.
  await page.locator('[data-atlas="famille-de-la-fiche"] button').first().click();
  await page.getByRole("button", { name: "Ajouter", exact: true }).click();
  await page.locator('[aria-label="avril"]').first().click();

  let contratId: string | null = null;
  await cas("le brouillon est en base sans qu'aucun bouton d'enregistrement soit touché", async () => {
    contratId = await brouillonEnBase(clientId, prestation);
    assert.ok(contratId, "rien n'est en base : quitter l'écran perdrait le contrat");
  });

  // ── Il quitte, par la barre du bas ──
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  const ligne = page.locator(`a.atlas-brin[href="/clients/${clientId}/contrat"]`);

  await cas("« Vos chantiers » porte le contrat commencé, à son nom", async () => {
    assert.equal(await ligne.count(), 1, "aucune ligne ne ramène au contrat sur l'accueil");
    const texte = (await ligne.innerText()).replace(/\s+/g, " ");
    assert.match(texte, /Contrat d'entretien/);
    assert.match(texte, new RegExp(nom));
    assert.match(texte, /à compléter/i, `l'état ne dit pas qu'il reste à chiffrer. Lu : « ${texte} »`);
  });

  await cas("toucher la ligne rouvre le contrat où il l'a laissé", async () => {
    await ligne.click();
    await page.waitForURL(`${BASE}/clients/${clientId}/contrat`, { timeout: 15_000 });
    await page.waitForSelector('[data-atlas="prestation-contrat"]');
    const lu = await page.locator('[data-atlas="prestation-contrat"]').innerText();
    assert.match(lu, new RegExp(prestation));
    // Rouvrir sans rien toucher ne crée pas un second brouillon.
    const { rows: brouillons } = await pool.query(
      `SELECT count(*)::int AS n FROM contrats_entretien WHERE client_id = $1 AND statut = 'brouillon'`,
      [clientId]
    );
    assert.equal(brouillons[0].n, 1);
  });

  // **Sa règle du 29 septembre 2026** : *« tout ce qui est devis, contrat
  // d'entretien, dernier devis ou autre doivent arriver là »*. Un contrat parti
  // reste sur l'accueil tant que le client n'a pas accepté, comme un devis
  // envoyé ; accepté, ses passages vivent au planning.
  // **L'ENVOI PAR SON GESTE, pas par la base — 3 octobre 2026.** Sa plainte :
  // *« je viens d'envoyer le contrat mais l'appli reste bloquée sur la page
  // d'envoi »*. Cette suite posait l'état « envoyé » à la main : elle éprouvait
  // l'accueil, jamais le bouton (`CLAUDE.md` §5 quater). Le contrat partait,
  // et l'écran restait sur la saisie, prêt à être renvoyé.
  let jeton = "";
  await cas("« Envoyer » ouvre la messagerie, puis l'écran montre le contrat parti", async () => {
    assert.ok(contratId);
    // Le canal se lit sur la fiche du client : sans téléphone, rien ne part.
    await pool.query(`UPDATE clients SET telephone = '0612345678' WHERE id = $1`, [clientId]);
    await page.goto(`${BASE}/clients/${clientId}/contrat`, { waitUntil: "networkidle" });
    await page.getByLabel(`Prix du passage de ${prestation}`).fill("45");
    await page.locator('[data-atlas="envoyer-contrat"]').click();

    const porte = page.locator("a[data-transmission-directe]");
    await porte.waitFor({ state: "attached", timeout: 30_000 });
    const adresse = decodeURIComponent((await porte.getAttribute("href")) ?? "");
    assert.match(adresse, /^sms:/, `l'appui n'a ouvert aucune messagerie (« ${adresse.slice(0, 40)} »)`);

    const { rows } = await pool.query(`SELECT statut, jeton FROM contrats_entretien WHERE id = $1`, [contratId]);
    assert.equal(rows[0]?.statut, "envoye", "le contrat n'est pas parti");
    jeton = rows[0].jeton as string;
    assert.ok(adresse.includes(`/contrat/${jeton}`), "le message ne porte pas le lien du contrat");

    const parti = await page
      .locator('[data-atlas="contrat-parti"]')
      .waitFor({ timeout: 15_000 })
      .then(
        () => true,
        () => false
      );
    assert.ok(parti, "l'écran est resté sur la saisie après l'envoi : il croit que rien n'est parti");
    assert.equal(await page.locator('[data-atlas="envoyer-contrat"]').count(), 0, "le bouton d'envoi est encore là");
  });

  await cas("parti chez le client, il reste, sans réponse et avec son jour d'envoi", async () => {
    assert.ok(jeton, "le contrat n'est pas parti : rien à lire sur l'accueil");
    await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
    const parti = page.locator(`a.atlas-brin[href="/clients/${clientId}/contrat"]`);
    assert.equal(await parti.count(), 1, "le contrat envoyé a quitté l'accueil");
    const texte = (await parti.innerText()).replace(/\s+/g, " ");
    assert.match(texte, /Contrat envoyé, sans réponse/i);
    assert.equal(await parti.locator('[data-atlas="precision-chantier"]').count(), 1, "le jour d'envoi manque");
  });

  // Sa règle du même jour : *« si l'utilisateur veut les retirer de la liste
  // des chantiers en cours, il doit pouvoir en les slidant sur le côté, mais ça
  // ne doit pas impacter le lien cliquable envoyé au client »*.
  await cas("glissé et retiré, il quitte la liste sans que rien ne soit effacé", async () => {
    await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
    await page.locator("[data-atlas-vivant='oui']").first().waitFor({ state: "attached", timeout: 30_000 });
    const ligne = page.locator(".atlas-ligne", { has: page.locator(`a.atlas-brin[href="/clients/${clientId}/contrat"]`) });
    await ligne.locator(".atlas-glisse").evaluate((el) => {
      el.scrollTo({ left: el.scrollWidth, behavior: "instant" as ScrollBehavior });
    });
    await page.waitForTimeout(400);
    await page.getByRole("button", { name: new RegExp(`^Retirer le contrat d'entretien d.*${nom}$`) }).click();
    // Le tiroir retient la ligne six secondes : l'écriture n'a lieu qu'à sa fermeture.
    await page.waitForTimeout(7_500);
    await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
    assert.equal(await page.locator(`a.atlas-brin[href="/clients/${clientId}/contrat"]`).count(), 0);
    const { rows } = await pool.query(`SELECT statut FROM contrats_entretien WHERE id = $1`, [contratId]);
    assert.equal(rows[0]?.statut, "envoye", "le contrat a été effacé ou a changé d'état");
  });

  await cas("le client ouvre encore son lien", async () => {
    const cotClient = await navigateur.newContext();
    const pageClient = await cotClient.newPage();
    const r = await pageClient.goto(`${BASE}/contrat/${jeton}`, { waitUntil: "networkidle" });
    assert.equal(r?.status(), 200);
    // **Il reconnaît SON contrat par son nom**, et non plus par la liste des
    // prestations : sa remarque du 1er novembre 2026, *« si le contrat fait
    // 20 pages, faut pas tout mettre »*, a laissé le détail au PDF
    // (`CLAUDE.md` §5 bis : le contrôle suit la règle, pas le libellé).
    assert.match(await pageClient.locator("body").innerText(), new RegExp(nom));
    // Le bouton du devis, en plein (sa demande du 3 octobre 2026) : un lien
    // souligné se perdait dans le texte.
    const telecharger = pageClient.locator('[data-atlas="telecharger-contrat"]');
    assert.equal((await telecharger.innerText()).trim(), "Télécharger mon contrat");
    const fond = await telecharger.evaluate((el) => getComputedStyle(el).backgroundColor);
    assert.doesNotMatch(fond, /rgba\(0, 0, 0, 0\)|transparent/, "le téléchargement n'est pas un bouton plein");

    // Les boutons du devis, refus compris (même jour) : ne pas donner suite
    // ouvre la confirmation, il n'envoie rien d'un seul appui.
    await pageClient.locator('[data-atlas="ne-pas-donner-suite"]').click();
    await pageClient.getByText("Vous ne donnez pas suite").waitFor({ timeout: 5_000 });
    const { rows: avant } = await pool.query(`SELECT statut FROM contrats_entretien WHERE id = $1`, [contratId]);
    assert.equal(avant[0]?.statut, "envoye", "un seul appui a refusé le contrat, sans confirmation");
    await pageClient.locator('[data-atlas="refuser-contrat"]').click();
    await pageClient.locator('[data-atlas="reponse-contrat-faite"]').waitFor({ timeout: 15_000 });
    const { rows: apres } = await pool.query(`SELECT statut FROM contrats_entretien WHERE id = $1`, [contratId]);
    assert.equal(apres[0]?.statut, "refuse", "la confirmation n'a pas enregistré le refus");
    await cotClient.close();
  });

  await cas("le client refuse : la ligne revient, pour qu'il le sache", async () => {
    await pool.query(`UPDATE contrats_entretien SET statut = 'refuse', repondu_le = now() WHERE id = $1`, [contratId]);
    await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
    const revenu = page.locator(`a.atlas-brin[href="/clients/${clientId}/contrat"]`);
    assert.equal(await revenu.count(), 1, "le refus du client ne se voit nulle part");
    assert.match((await revenu.innerText()).replace(/\s+/g, " "), /Contrat refusé/i);
  });

  await cas("accepté, il quitte la liste", async () => {
    await pool.query(`UPDATE contrats_entretien SET statut = 'accepte', repondu_le = now() WHERE id = $1`, [contratId]);
    await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
    assert.equal(await page.locator(`a.atlas-brin[href="/clients/${clientId}/contrat"]`).count(), 0);
  });

  await cas("le jour d'envoi et le jour de réponse sont ceux du patron, pas ceux de Greenwich", async () => {
    // Un instant enregistré se lit à l'heure de Paris (`jourIso`) : à minuit et
    // demie chez lui, l'horodatage dit encore la veille en UTC, et l'écran
    // écrivait « Accepté le 1er janvier » pour un accord du 2.
    const lire = async () => {
      await page.goto(`${BASE}/clients/${clientId}/contrat`, { waitUntil: "networkidle" });
      return (await page.locator('[data-atlas="contrat-parti"]').innerText()).replace(/\s+/g, " ");
    };
    await pool.query(
      `UPDATE contrats_entretien SET statut = 'accepte', repondu_le = '2026-01-01T23:30:00Z' WHERE id = $1`,
      [contratId]
    );
    assert.match(await lire(), /Accepté le 2 janvier/);
    await pool.query(
      `UPDATE contrats_entretien SET statut = 'envoye', repondu_le = NULL, envoye_le = '2026-03-31T22:30:00Z' WHERE id = $1`,
      [contratId]
    );
    assert.match(await lire(), /Envoyé le 1ᵉʳ avril/);
  });

  await pool.end();
  await navigateur.close();
  if (echecs > 0) {
    console.error(`❌ ${echecs} cas en échec`);
    process.exit(1);
  }
  console.log("✅ Un contrat commencé puis quitté se retrouve dans « Vos chantiers ».");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
