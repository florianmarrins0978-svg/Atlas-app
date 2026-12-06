import assert from "node:assert/strict";
import { lancerNavigateur } from "./e2e-browser";
import { ADRESSE } from "./_adresse";

/**
 * LA FICHE CLIENT, D'APLOMB : « Je rédige à la main » au milieu, l'adresse lue
 * en entier.
 *
 * ───────────────────────────────────────────────────────────────────────────
 * **Sa planche « A », codée le 6 décembre 2026**
 * (`appli/soignee/fiche-client-plus-jolie.html`, *« tu peux coder la A »*).
 * Deux défauts y étaient montrés du doigt, et aucun contrôle ne les voyait :
 *
 * 1. **« Je rédige à la main » se collait à gauche.** La capsule prend 66 % de
 *    la largeur et se centrait par `alignSelf`, qui ne vaut que dans une
 *    colonne flex. Depuis le 1er novembre, elle est enveloppée d'un bloc qui
 *    garde sa place pendant la dictée : le centrage ne jouait plus, et
 *    personne ne l'a vu pendant un mois. La racine est dans le bouton
 *    (`PrimaryButton.tsx`), pas dans cet écran : il se centre seul, quel que
 *    soit ce qui l'entoure.
 * 2. **Une adresse de chantier réelle se coupait au bord de la case.** Le
 *    numéro, la rue, et la ville disparaissait : on ne relisait plus ce qu'on
 *    venait de dicter.
 *
 * **Elle mesure la RÈGLE, pas un chiffre de style** (`CLAUDE.md` §5 bis) : le
 * milieu du bouton contre le milieu du formulaire, et un texte dont rien ne
 * déborde. Elle survivra à un changement de largeur, de marge ou de case.
 */
const BASE = ADRESSE;

/**
 * Écrit en clair : `_suites-ciblees.mjs` dérive de cette chaîne quelles
 * suites éprouvent quel écran.
 */
const PAGE_ENTIERE = "/chantiers/nouveau";

/** Une adresse de chantier de la longueur des vraies, fictive. */
const ADRESSE_LONGUE = "14 chemin des Hauts de la Vallée aux Peupliers, 78200 Mantes-la-Ville";

let echecs = 0;
async function cas(nom: string, verifier: () => Promise<void>) {
  try {
    await verifier();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

async function seConnecter(page: import("playwright").Page) {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 60_000 });
}

async function main() {
  console.log("=== La fiche client, d'aplomb ===\n");

  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await contexte.newPage();
  await seConnecter(page);

  await page.goto(`${BASE}${PAGE_ENTIERE}`, { waitUntil: "networkidle" });
  const ecrire = page.locator('[data-atlas="action-ecrire"]');
  await ecrire.waitFor({ state: "visible", timeout: 30_000 });
  await page.waitForTimeout(600);

  await cas("« Je rédige à la main » est au milieu du formulaire", async () => {
    // **On refuse de conclure sur une boîte de zéro pixel** (`CLAUDE.md` §5) :
    // deux largeurs nulles rendraient un écart nul, c'est-à-dire un vert.
    const mesure = (await ecrire.evaluate((bouton) => {
      const form = bouton.closest("form");
      if (!form) return { erreur: "le bouton n'est plus dans le formulaire de la fiche" };
      const b = bouton.getBoundingClientRect();
      const f = form.getBoundingClientRect();
      const style = getComputedStyle(form);
      const gauche = f.left + parseFloat(style.paddingLeft);
      const droite = f.right - parseFloat(style.paddingRight);
      if (b.width === 0 || droite - gauche <= 0) return { erreur: "une boîte mesure zéro pixel : la mise en page n'est pas posée" };
      return { ecart: b.left + b.width / 2 - (gauche + droite) / 2, largeur: b.width, place: droite - gauche };
    })) as { ecart?: number; largeur?: number; place?: number; erreur?: string };
    if (mesure.erreur) throw new Error(mesure.erreur);
    assert.ok(
      mesure.largeur! < mesure.place! - 20,
      `le bouton occupe ${Math.round(mesure.largeur!)} px sur ${Math.round(mesure.place!)} : ` +
        "à pleine largeur il serait centré par construction, et ce contrôle ne prouverait rien",
    );
    assert.ok(
      Math.abs(mesure.ecart!) <= 1,
      `le milieu du bouton est à ${mesure.ecart!.toFixed(1)} px du milieu du formulaire : il penche d'un côté`,
    );
  });

  const adresse = page.getByLabel("Adresse du chantier", { exact: true });
  await adresse.fill(ADRESSE_LONGUE);
  // La liste des adresses proposées peut s'ouvrir dessous : elle ne change
  // rien à la case, qu'on mesure seule.
  await page.waitForTimeout(400);

  await cas("une adresse longue se lit en entier, sans rien couper", async () => {
    const mesure = (await adresse.evaluate((el) => {
      const r = el.getBoundingClientRect();
      if (r.width === 0) return { erreur: "la case de l'adresse mesure zéro pixel" };
      return {
        deborde: el.scrollWidth - el.clientWidth,
        cache: el.scrollHeight - el.clientHeight,
        hauteur: r.height,
      };
    })) as { deborde?: number; cache?: number; hauteur?: number; erreur?: string };
    if (mesure.erreur) throw new Error(mesure.erreur);
    assert.ok(
      mesure.deborde! <= 0,
      `${mesure.deborde} px de l'adresse sont hors de la case : la fin, c'est-à-dire la ville, ne se lit pas`,
    );
    assert.ok(mesure.cache! <= 1, `${mesure.cache} px de l'adresse sont cachés sous le bas de la case`);
    assert.ok(mesure.hauteur! > 50, `la case garde ${Math.round(mesure.hauteur!)} px : elle n'a pas grandi avec l'adresse`);
  });

  await cas("« Entrée » n'ouvre pas de seconde ligne dans l'adresse", async () => {
    await adresse.press("End");
    await adresse.press("Enter");
    const valeur = await adresse.inputValue();
    assert.equal(valeur, ADRESSE_LONGUE, `l'adresse est devenue « ${JSON.stringify(valeur)} »`);
  });

  await contexte.close();
  await navigateur.close();

  if (echecs > 0) {
    console.error(`\n❌ ${echecs} contrôle(s) en échec.`);
    process.exit(1);
  }
  console.log("\n✅ La fiche client est d'aplomb.");
}

main().catch((erreur) => {
  console.error(erreur);
  process.exit(1);
});
