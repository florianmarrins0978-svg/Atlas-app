import assert from "node:assert/strict";
import type { Page } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { GRILLES_PAR_DEFAUT, type NatureGrille } from "../src/lib/grille-prix";
import { ADRESSE } from "./_adresse";

/** Les natures affichées, dans l'ordre de l'écran (`GrillesPrixClient`). */
const NATURES: NatureGrille[] = ["abattage", "grumes", "fendage", "dessouchage", "haie"];

// **Les trois grilles de prix, dans un vrai navigateur, sur un vrai téléphone.**
//
// Ce que les suites sans navigateur ne peuvent pas voir, et qui a déjà coûté
// trois défauts réels à ce projet — une barre de navigation en trop, un ordre
// de totaux, une pile de notifications qui poussait le contenu hors de l'écran :
// **un écran juste en base peut être inutilisable en main.**
//
// Ici, trois choses qu'aucun test de fonction n'attrape :
//
//   1. la grille est **atteignable** depuis les réglages — un écran qu'on ne
//      trouve pas n'existe pas ;
//   2. un prix saisi **survit au rechargement**. Un champ qui se vide après
//      coup ferait croire au patron qu'il a mal tapé, dix fois de suite ;
//   3. elle tient dans la largeur d'un vrai téléphone. Huit colonnes de
//      diamètres en auraient fait quarante par colonne : c'est pour ça qu'elle
//      est dépliée en blocs, et c'est ce qu'on vérifie ;
//   4. **les trois grilles sont là** — abattre, fendre, tailler. Une grille
//      qu'il ne voit pas n'existe pas pour lui.

const BASE = ADRESSE;
async function main() {
  const navigateur = await lancerNavigateur();
  // L'écran du patron vient de `e2e-browser` : 390 px de large, et non les 393
  // qu'on écrivait ici — trois pixels de marge qu'on s'accordait à soi-même.
  const contexte = await navigateur.newContext();
  const page = await contexte.newPage();

  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`);

  // --- 1. On la trouve depuis les réglages ---------------------------------
  // Depuis le 14 août 2026, les prix vivent sous « Tarifs & catalogue » —
  // main-d'œuvre, machine et matière au même endroit (`ARCHITECTURE.md` §96).
  await page.goto(`${BASE}/reglages/tarifs`, { waitUntil: "networkidle" });
  const lien = page.getByRole("link", { name: /Mes prix/i });
  assert.equal(await lien.count(), 1, "Aucun lien vers les grilles dans les réglages : l'écran est introuvable.");
  await lien.click();
  await page.waitForURL(/\/reglages\/prix/);
  console.log("  ✓ les grilles s'atteignent depuis les réglages");

  // **Le décompte AVANT de remplir quoi que ce soit.**
  //
  // Ce contrôle se croyait seul à écrire dans cette grille. Il ne l'est pas :
  // sur le devis, enregistrer une ligne range son prix dans la bonne case
  // (`apprendrePrixGrille`), et toute suite qui chiffre un devis avant celle-ci
  // remplit donc une case. On mesure l'ÉCART que produit notre propre saisie,
  // seule chose dont ce contrôle réponde.
  //
  // **Le décompte est celui de la RANGÉE depuis le 30 novembre 2026** (planche
  // `appli/soignee/mes-prix-et-catalogue.html`) : « 4 cases remplies sur 82 »
  // est parti à sa demande, chaque façon et chaque hauteur dit le sien
  // (« 1 prix sur 8 », « Aucun prix »). Le contrôle lit donc celui-là
  // (`CLAUDE.md` §5 bis).
  const RANGEE = /^Fût 10 à 15 m (Aucun prix|\d+ prix sur \d+)$/;
  await page.getByRole("button", { name: RANGEE }).waitFor({ timeout: 30_000 });
  const decompteAvant = await lireDecompte(page, RANGEE);

  // --- 2. Un prix saisi survit au rechargement -----------------------------
  //
  // Le bloc « 10 à 15 m », le diamètre « 40 à 50 cm » : la case qu'un chêne
  // ordinaire désigne. Elle se lit comme un tarif, et s'ouvre au toucher.
  await page.getByRole("button", { name: RANGEE }).click();
  await ouvrirLaCase(page, RANGEE);
  // **Le nom accessible porte la grille ET la rangée.** « 40 à 50 cm » désigne
  // aussi une souche à arracher : viser le libellé court seul vérifierait un
  // jour le prix d'une souche en croyant vérifier celui d'une fente.
  const champ = page.getByLabel("Fendre le bois, Fût 10 à 15 m, 40 à 50 cm");
  await champ.fill("270");
  // Entrée enregistre et referme, comme « Fermer ».
  await champ.press("Enter");
  await page.waitForTimeout(1200);

  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("button", { name: RANGEE }).click();
  const caseLue = await laRangee(page, RANGEE).getByRole("button", { name: /^40 à 50 cm/ }).innerText();
  assert.match(caseLue, /270/, `Le prix ne survit pas au rechargement : le patron croirait avoir mal tapé. Lu : « ${caseLue} »`);
  console.log("  ✓ un prix saisi survit au rechargement");

  // --- 3. Le décompte dit ce qui reste à faire -----------------------------
  // **Le total se calcule, il ne se recopie pas** : une rangée a autant de
  // cases que de tranches de diamètre.
  const TOTAL = GRILLES_PAR_DEFAUT.axes.diametres.length;
  const corps = await page.locator("body").innerText();
  const decompteApres = await lireDecompte(page, RANGEE);
  assert.equal(decompteApres.total, TOTAL, `La rangée annonce ${decompteApres.total} cases au lieu de ${TOTAL}.`);
  assert.equal(
    decompteApres.remplies,
    decompteAvant.remplies + 1,
    `Le décompte n'a pas suivi la case qu'on vient de remplir : ` +
      `${decompteAvant.remplies} avant, ${decompteApres.remplies} après.`
  );
  console.log(`  ✓ la rangée dit combien de prix sont posés, sur ${TOTAL}`);

  // --- 3 bis. Les CINQ grilles sont là -------------------------------------
  //
  // **Ses réponses du 8 août**, à deux séries de questions : l'abattage à la
  // technique × le diamètre, la haie au mètre linéaire, puis « le dessouchage
  // oui, et les grumes aussi ». Une grille qui n'apparaît pas à l'écran
  // n'existe pas pour lui : elle ne se remplira jamais.
  //
  // Insensible à la casse : `innerText` rend le texte TEL QU'IL S'AFFICHE, et
  // le titre d'un paquet est en capitales.
  for (const titre of NATURES.map((n) => GRILLES_PAR_DEFAUT.natures.find((x) => x.cle === n)!.titre)) {
    assert.match(corps, new RegExp(titre, "i"), `La grille « ${titre} » n'est pas à l'écran.`);
  }
  assert.match(
    corps,
    /Prix du mètre linéaire/,
    "La haie n'a pas sa case : elle n'a qu'un prix, elle doit se remplir sans déplier quoi que ce soit."
  );
  // Le dessouchage n'a qu'un axe : ses diamètres doivent être là sans qu'on ait
  // à déplier quoi que ce soit.
  const souches = page
    .locator("section", { has: page.getByRole("heading", { name: "Dessoucher" }) })
    .getByRole("button", { name: /(Sans prix|€|d'un devis)$/ });
  assert.equal(
    await souches.count(),
    TOTAL,
    "Le dessouchage ne montre pas toutes ses cases : elles sont repliées pour rien."
  );
  console.log("  ✓ les cinq grilles sont à l'écran, chacune dans sa forme");

  // --- 4. Rien ne déborde de l'écran ---------------------------------------
  //
  // Le contrôle qui justifie la forme dépliée. Un tableau à huit colonnes
  // passerait tous les tests de fonction et serait illisible en main.
  const debordement = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  assert.ok(
    debordement <= 1,
    `La page déborde de ${debordement} px : la grille ne tient pas dans un téléphone.`
  );
  console.log("  ✓ rien ne déborde de la largeur d'un vrai téléphone");

  // --- 5. Vider une case la rend à la question -----------------------------
  //
  // Se corriger doit être possible. Une case qu'on vide redevient une question
  // posée ; un zéro enregistré se proposerait sur un devis.
  await ouvrirLaCase(page, RANGEE);
  await page.getByLabel("Fendre le bois, Fût 10 à 15 m, 40 à 50 cm").fill("");
  await page.getByLabel("Fendre le bois, Fût 10 à 15 m, 40 à 50 cm").press("Enter");
  await page.waitForTimeout(1200);
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("button", { name: RANGEE }).waitFor({ timeout: 30_000 });
  // **On revient au décompte de DÉPART, pas à zéro** : toute suite qui chiffre
  // un devis avant celle-ci y range un prix.
  const decompteFinal = await lireDecompte(page, RANGEE);
  assert.equal(
    decompteFinal.remplies,
    decompteAvant.remplies,
    "Une case vidée reste enregistrée : le patron ne peut pas revenir sur un prix faux. " +
      `(${decompteAvant.remplies} au départ, ${decompteFinal.remplies} après l'avoir vidée.)`
  );
  console.log("  ✓ vider une case la rend à la question");

  await navigateur.close();
  console.log("✅ Les grilles se trouvent, se remplissent, se corrigent, et tiennent dans un téléphone.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

/** La rangée « Fût 10 à 15 m » de la fente, et ce qu'elle déplie. */
function laRangee(page: Page, rangee: RegExp) {
  return page.locator("li", { has: page.getByRole("button", { name: rangee }) }).last();
}

/** Touche la case « 40 à 50 cm » de la rangée dépliée : son champ s'ouvre. */
async function ouvrirLaCase(page: Page, rangee: RegExp) {
  await laRangee(page, rangee).getByRole("button", { name: /^40 à 50 cm/ }).click();
  await page.getByLabel("Fendre le bois, Fût 10 à 15 m, 40 à 50 cm").waitFor({ timeout: 10_000 });
}

/**
 * « N prix sur M », ou « Aucun prix », lu sur la rangée.
 *
 * Une seule écriture de cette lecture : recopiée aux trois endroits qui en ont
 * besoin, elle finirait par lire deux choses différentes du même écran.
 */
async function lireDecompte(page: Page, rangee: RegExp): Promise<{ remplies: number; total: number }> {
  const lu = (await page.getByRole("button", { name: rangee }).innerText()).replace(/\s+/g, " ");
  if (/Aucun prix/.test(lu)) return { remplies: 0, total: GRILLES_PAR_DEFAUT.axes.diametres.length };
  const trouve = /(\d+) prix sur (\d+)/.exec(lu);
  if (!trouve) throw new Error(`La rangée n'annonce aucun décompte. Lu : « ${lu} »`);
  return { remplies: Number(trouve[1]), total: Number(trouve[2]) };
}
