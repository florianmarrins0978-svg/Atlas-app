import { lancerNavigateur } from "./e2e-browser";
import assert from "node:assert/strict";
import { ADRESSE } from "./_adresse";

// La flèche « retour » ramène-t-elle d'où l'on vient ?
//
// **Le patron, le 17 août 2026 :** *« lorsque je vais dans mes prix et que je
// fais un retour, je retourne directement dans l'application et pas dans la
// catégorie tarif. Corrige ça. »*
//
// Les réglages ont deux étages : une rubrique (Tarifs & catalogue, Atlas IA),
// et sous elle des écrans qui n'ont **qu'une seule porte**. Trois de ces
// écrans-là renvoyaient à la racine des réglages, ou nulle part :
//
//   | L'écran | Sa seule porte | Où la flèche menait |
//   |---|---|---|
//   | Mes prix | Tarifs & catalogue | la racine des réglages |
//   | Le catalogue | Tarifs & catalogue | **aucune flèche du tout** |
//   | Le vocabulaire | Atlas IA | la racine des réglages |
//
// **Aucun test ne pouvait le voir**, parce qu'aucun ne PARCOURAIT le chemin :
// on ouvrait chaque écran par son adresse, où la question ne se pose pas. Cette
// suite entre par la porte, puis ressort par la flèche — comme lui.
//
// **Ce qu'elle exige d'un nouvel écran :** l'ajouter à la table ci-dessous.
// Deux étages, c'est déjà assez pour se perdre ; trois le seront davantage.

const BASE = ADRESSE;

/** Chaque porte : la page d'où l'on part, et l'écran qu'elle ouvre. */
const PORTES: { depuis: string; vers: string; nom: string }[] = [
  { depuis: "/reglages/tarifs", vers: "/reglages/prix", nom: "Mes prix" },
  { depuis: "/reglages/tarifs", vers: "/catalogue", nom: "Le catalogue" },
  // **Le vocabulaire n'est PAS ici, et ce n'est pas un oubli.** Son renvoi
  // n'apparaît que pour le compte éditeur (`src/server/editeur.ts`), que le
  // compte de démonstration n'est pas : la suite ne peut pas l'atteindre. Son
  // retour a été corrigé en même temps (`/reglages/ia`), mais **il n'est pas
  // éprouvé ici** — l'écrire vaut mieux que de laisser croire le contraire
  // (`AGENTS.md`).
  { depuis: "/reglages/prix", vers: "/reglages/prix/mesures", nom: "Mes mesures" },
  // Un témoin, et il compte : celui-ci était déjà juste. Sans lui, une suite
  // qui exigerait « jamais /reglages » passerait au vert en cassant les
  // rubriques de premier étage.
  { depuis: "/reglages", vers: "/reglages/agenda", nom: "L'agenda (témoin)" },
];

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

  // **Avant la connexion, la porte** : elle mène aux deux mêmes pages
  // (`src/app/bienvenue/page.tsx`). Leur « Retour » y revenait déjà, par `./`
  // que le middleware renvoie à la porte (`src/middleware.ts`) ; il y revient
  // désormais par `public/retour.js`. Ce cas garde le chemin, il ne prouve pas
  // le script : sans lui, il resterait vert.
  await cas("la porte : « Retour » des conditions d'utilisation ramène à la porte", async () => {
    await page.goto(`${BASE}/bienvenue`, { waitUntil: "networkidle" });
    await page.locator('a[href="/conditions-utilisation.html"]').click();
    await page.waitForURL(`${BASE}/conditions-utilisation.html`, { timeout: 15_000 });
    await page.locator("header a.retour").click();
    await page.waitForURL(`${BASE}/bienvenue`, { timeout: 15_000 });
  });

  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 20_000 });

  for (const { depuis, vers, nom } of PORTES) {
    await cas(`${nom} : on y entre, et la flèche ramène à « ${depuis} »`, async () => {
      await page.goto(`${BASE}${depuis}`, { waitUntil: "networkidle" });

      const porte = page.locator(`a[href="${vers}"]`);
      assert.ok(
        (await porte.count()) >= 1,
        `aucune porte vers ${vers} depuis ${depuis} — l'écran est devenu inatteignable`
      );
      await porte.first().click();
      await page.waitForURL(`${BASE}${vers}`, { timeout: 15_000 });

      // **La flèche doit exister.** Sans elle — le cas du catalogue — il n'y a
      // pas de mauvais retour : il n'y a pas de retour du tout, et c'est pire.
      //
      // **On l'ATTEND plutôt que de la compter tout de suite.** Ces écrans ont
      // un `loading.tsx` : au moment où l'adresse change, c'est encore le
      // squelette qui est affiché, et un comptage immédiat rend zéro. Un
      // contrôle qui accuse « aucune flèche » alors qu'elle arrive une seconde
      // plus tard envoie chercher au mauvais endroit (`CLAUDE.md` §5).
      const fleche = page.locator('a[aria-label^="Retour"]').first();
      try {
        await fleche.waitFor({ state: "visible", timeout: 15_000 });
      } catch {
        assert.fail(`aucune flèche de retour sur ${vers} : on y entre sans pouvoir en ressortir`);
      }

      // **La destination se lit sur le lien, pas seulement après le clic.**
      // C'est elle, le défaut du patron ; la mesurer directement dit quel
      // écran est fautif plutôt que « on est arrivé ailleurs ».
      const destination = await fleche.getAttribute("href");
      assert.equal(
        destination,
        depuis,
        `la flèche de ${vers} pointe sur « ${destination} » au lieu de « ${depuis} » — il faut rouvrir la rubrique pour reprendre`
      );

      await fleche.click();
      await page.waitForURL(`${BASE}${depuis}`, { timeout: 15_000 });
    });
  }

  // **Les deux pages légales, depuis Réglages** — sa demande du 28 décembre
  // 2026 : *« Connecte les deux pages […] vérifie la fin pour être sûr que ça
  // marche »*. Ce ne sont pas des écrans de l'appli : pas de flèche, mais leur
  // « Retour » en tête et au pied, que `public/retour.js` renvoie à l'écran
  // quitté. Sans lui, ce lien menait à l'accueil. Les deux liens de chaque
  // page sont joués, puis l'aller et retour d'une page légale à l'autre.
  for (const { adresse, nom } of [
    { adresse: "/conditions-utilisation.html", nom: "les conditions d'utilisation" },
    { adresse: "/confidentialite.html", nom: "la politique de confidentialité" },
  ]) {
    for (const ou of ["header a.retour", "footer a.retour"]) {
      await cas(`${nom} : Réglages y mène, et « Retour » (${ou.startsWith("header") ? "en tête" : "au pied"}) ramène à Réglages`, async () => {
        await page.goto(`${BASE}/reglages`, { waitUntil: "networkidle" });
        const porte = page.locator(`a[href="${adresse}"]`);
        assert.equal(await porte.count(), 1, `aucune porte vers ${adresse} sur Réglages, ou plusieurs`);
        await porte.click();
        await page.waitForURL(`${BASE}${adresse}`, { timeout: 15_000 });
        await page.locator(ou).click();
        await page.waitForURL(`${BASE}/reglages`, { timeout: 15_000 });
      });
    }
  }
  // **Par où il entre, lui : l'onglet « Réglages » de la barre du bas**
  // (`AtlasBottomNav.tsx`), un lien qui ne recharge pas la page (trouvé par la
  // seconde revue du 28 décembre). « Retour » recule alors vers une entrée que
  // l'appli a posée elle-même, et non vers une page chargée.
  await cas("de l'accueil, l'onglet Réglages, une page légale : « Retour » rend Réglages, liens compris", async () => {
    await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
    await page.locator('nav[aria-label="Navigation principale"] a[href="/reglages"]').click();
    await page.waitForURL(`${BASE}/reglages`, { timeout: 15_000 });
    await page.locator('a[href="/confidentialite.html"]').click();
    await page.waitForURL(`${BASE}/confidentialite.html`, { timeout: 15_000 });
    await page.locator("header a.retour").click();
    await page.waitForURL(`${BASE}/reglages`, { timeout: 15_000 });
    await page.locator('nav[aria-label="Documents légaux"]').waitFor({ state: "visible", timeout: 15_000 });
  });
  await cas("d'une page légale à l'autre, « Retour » revient pas à pas jusqu'à Réglages", async () => {
    await page.goto(`${BASE}/reglages`, { waitUntil: "networkidle" });
    await page.locator('a[href="/conditions-utilisation.html"]').click();
    await page.waitForURL(`${BASE}/conditions-utilisation.html`, { timeout: 15_000 });
    await page.locator('footer a[href="confidentialite.html"]').click();
    await page.waitForURL(`${BASE}/confidentialite.html`, { timeout: 15_000 });
    await page.locator("header a.retour").click();
    await page.waitForURL(`${BASE}/conditions-utilisation.html`, { timeout: 15_000 });
    await page.locator("header a.retour").click();
    await page.waitForURL(`${BASE}/reglages`, { timeout: 15_000 });
  });
  // **Le sommaire n'empile rien** (trouvé par la revue du 28 décembre) : une
  // ancre touchée ajoutait une entrée d'historique, et « Retour » remontait en
  // haut de la même page au lieu de revenir à Réglages.
  await cas("après deux articles du sommaire, « Retour » ramène encore à Réglages", async () => {
    await page.goto(`${BASE}/reglages`, { waitUntil: "networkidle" });
    await page.locator('a[href="/confidentialite.html"]').click();
    await page.waitForURL(`${BASE}/confidentialite.html`, { timeout: 15_000 });
    await page.locator('a[href="#a5"]').first().click();
    await page.waitForURL(`${BASE}/confidentialite.html#a5`, { timeout: 15_000 });
    await page.locator('a[href="#a3"]').first().click();
    await page.waitForURL(`${BASE}/confidentialite.html#a3`, { timeout: 15_000 });
    await page.locator("footer a.retour").click();
    await page.waitForURL(`${BASE}/reglages`, { timeout: 15_000 });
  });
  // Un clic avec une touche suit le vrai lien : il ouvre la cible écrite dans
  // un onglet, et la page reste où elle est.
  await cas("« Retour » touché avec Ctrl ouvre sa cible dans un onglet, sans reculer", async () => {
    await page.goto(`${BASE}/reglages`, { waitUntil: "networkidle" });
    await page.locator('a[href="/conditions-utilisation.html"]').click();
    await page.waitForURL(`${BASE}/conditions-utilisation.html`, { timeout: 15_000 });
    const onglet = contexte.waitForEvent("page", { timeout: 15_000 });
    await page.locator("header a.retour").click({ modifiers: ["ControlOrMeta"] });
    const neuf = await onglet;
    await neuf.close();
    assert.equal(new URL(page.url()).pathname, "/conditions-utilisation.html", `la page a reculé vers ${page.url()}`);
  });
  // Le témoin : ouverte seule, sans page du site derrière elle, « Retour »
  // garde sa cible et mène à l'appli. Sans lui, un `history.back()` sans
  // condition passerait les cas ci-dessus et sortirait de l'appli ici.
  await cas("ouverte seule, « Retour » mène à l'appli", async () => {
    const seule = await contexte.newPage();
    await seule.goto(`${BASE}/confidentialite.html`, { waitUntil: "networkidle" });
    await seule.locator("header a.retour").click();
    await seule.waitForURL((u) => !u.pathname.endsWith(".html"), { timeout: 15_000 });
    await seule.close();
  });

  await contexte.close();
  await navigateur.close();

  console.log(`\n${echecs === 0 ? "✅" : "❌"} Les retours des réglages — ${echecs} échec(s).`);
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
