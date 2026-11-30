import assert from "node:assert/strict";
import type { Page } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { GRILLES_PAR_DEFAUT } from "../src/lib/grille-prix";
import { ADRESSE } from "./_adresse";

// **« Je dois pouvoir ajouter ou retirer des cases. »** — le patron, le 14 août
// 2026, capture de l'écran « Mes prix » à l'appui. Trois formes dessinées
// (`maquettes/atlas-grilles-cases.html`), et sa réponse : *« code les toutes »*.
//
// Les règles sont éprouvées sans navigateur (`test-cases-reglables.ts`), le
// parcours en base aussi (`test-cases-reglables-db.ts`). Ce que CETTE suite
// tient, et qu'aucune des deux ne peut tenir :
//
//   · **la conséquence est SOUS SES YEUX avant qu'il valide.** Une tranche de
//     diamètre en pose dix d'un coup ; un écran qui le tait transforme un geste
//     anodin en dix questions surprises au chantier suivant ;
//   · **un refus lui parvient.** La dernière tranche est ouverte : tout ce qui
//     dépasse 90 cm y tombe déjà. Le refus doit s'afficher ET dire quoi faire,
//     sinon il réessaie trois fois et croit l'application cassée ;
//   · **le tiroir « Annuler » s'ouvre**, et dit combien de prix partent avec ;
//     rien n'est écrit tant qu'il est ouvert ;
//   · **les trois formes existent** : dans la grille, dans « Mes mesures », et
//     un travail entier.
//
// **Elle repart de ce qu'elle a trouvé.** L'écran est partagé avec
// `test-grille-prix-e2e`, qui compte les cases : une tranche oubliée ici la
// ferait rougir ailleurs, et l'échec accuserait le décompte.

const BASE = ADRESSE;
const DIAMETRES = GRILLES_PAR_DEFAUT.axes.diametres.length;
const FACONS = GRILLES_PAR_DEFAUT.axes.techniques.length;

/** Les cases d'une grille, au toucher : une ligne qui porte un prix, ou « Sans prix ». */
const CASE = /(Sans prix|€|d'un devis)$/;
const paquet = (page: Page, titre: string) =>
  page.locator("section", { has: page.getByRole("heading", { name: titre, exact: true }) });

/**
 * Ce que l'écran montre de ses axes. **Le décompte « N cases remplies sur 82 »
 * est parti le 30 novembre 2026, à sa demande** (planche
 * `appli/soignee/mes-prix-et-catalogue.html`) : la grille se mesure donc à ce
 * qu'elle peint. Le dessouchage déplie ses diamètres sans qu'on touche rien,
 * l'abattage a une rangée par façon (`CLAUDE.md` §5 bis : viser la règle,
 * jamais une phrase de l'écran).
 */
async function axesVus(page: Page): Promise<{ diametres: number; facons: number }> {
  return {
    diametres: await paquet(page, "Dessoucher").getByRole("button", { name: CASE }).count(),
    facons: await paquet(page, "Abattre un arbre").locator("button[aria-expanded]").count(),
  };
}

/** Le tiroir des retirés, ouvert. Son minuteur écrit le retrait en se fermant. */
const tiroirOuvert = (page: Page) => page.locator(".atlas-tiroir[data-ouvert='oui']").first();

async function main() {
  const navigateur = await lancerNavigateur();
  // Son écran : les encarts de conséquence et les rangs se lisent autrement sur
  // un ordinateur, et c'est sur un téléphone qu'il règle ses prix.
  const contexte = await navigateur.newContext({ viewport: { width: 390, height: 664 } });
  const page = await contexte.newPage();

  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`);

  await page.goto(`${BASE}/reglages/prix`, { waitUntil: "networkidle" });
  assert.deepEqual(
    await axesVus(page),
    { diametres: DIAMETRES, facons: FACONS },
    "L'écran ne part pas des grilles d'origine : une suite a laissé quelque chose."
  );
  console.log(`  ✓ l'écran part de ses ${DIAMETRES} diamètres et ${FACONS} façons`);

  // --- 1. La conséquence est dite AVANT de valider -------------------------
  const auPied = page.getByRole("button", { name: /^Au pied (Aucun prix|\d+ prix sur \d+)$/ });
  await auPied.click();
  const rangee = page.locator("li", { has: auPied }).last();
  await rangee.getByRole("button", { name: "Ajouter un diamètre" }).click();

  const encart = page.getByText(/ajoutera \d+ cases? :/);
  await encart.waitFor({ state: "visible" });
  const dit = await encart.innerText();
  assert.match(dit, /10 cases/, `L'écran annonce « ${dit} » : une tranche de diamètre en pose dix.`);
  for (const grille of ["abattre", "fendre", "dessoucher"]) {
    assert.ok(dit.toLowerCase().includes(grille), `L'encart ne nomme pas « ${grille} ». Lu : « ${dit} »`);
  }
  console.log("  ✓ l'écran annonce les dix cases, et nomme les grilles touchées");

  // --- 2. Un refus lui parvient, et dit quoi faire -------------------------
  await page.getByLabel("Borne basse, en cm").first().fill("90");
  await page.getByLabel(/Borne haute, en cm/).first().fill("120");
  await page.getByRole("button", { name: "Ajouter", exact: true }).first().click();

  // On vise le `role="alert"` qui PARLE : un autre, vide, peut en porter le rôle.
  const refus = page.locator('[role="alert"]').filter({ hasText: /.+/ }).first();
  await refus.waitFor({ state: "visible", timeout: 10_000 });
  const raison = await refus.innerText();
  assert.match(raison, /borne haute/i, `Le refus n'explique pas ce qui bloque : « ${raison} »`);
  assert.match(raison, /Retirez-la d'abord/i, `Le refus ne dit pas comment s'en sortir : « ${raison} »`);
  await page.reload({ waitUntil: "networkidle" });
  assert.equal((await axesVus(page)).diametres, DIAMETRES, "Une tranche refusée a quand même été posée.");
  console.log("  ✓ le refus s'affiche, et dit quoi faire");

  // --- 3. Retirer : le tiroir dit ce qu'il emporte, et rend --------------
  // **Retirer passe par la case ouverte** depuis le 30 novembre 2026 : les
  // croix grises sont parties.
  await auPied.click();
  await rangee.getByRole("button", { name: /^jusqu'à 20 cm/ }).click();
  await page.getByRole("button", { name: "Retirer la tranche jusqu'à 20 cm" }).click();
  const tiroir = tiroirOuvert(page);
  await tiroir.waitFor({ state: "visible", timeout: 10_000 });
  const dire = await tiroir.innerText();
  assert.match(dire, /jusqu'à 20 cm/, `Le tiroir ne nomme pas ce qui est parti : « ${dire} »`);
  assert.match(dire, /prix/i, `Le tiroir ne dit pas ce qui part avec : « ${dire} »`);
  // Une tranche de diamètre sert à trois grilles : elle quitte les trois.
  assert.equal((await axesVus(page)).diametres, DIAMETRES - 1, "La tranche retirée est restée sur le dessouchage.");
  console.log("  ✓ retirer une tranche la retire de toutes les grilles, et le tiroir le dit");

  await tiroir.getByRole("button", { name: /Annuler/ }).click();
  assert.equal((await axesVus(page)).diametres, DIAMETRES, "« Annuler » n'a pas rendu la tranche.");
  // Rien n'a été écrit : le serveur la rend aussi.
  await page.reload({ waitUntil: "networkidle" });
  assert.equal((await axesVus(page)).diametres, DIAMETRES, "La tranche annulée a quand même été retirée en base.");
  console.log("  ✓ « Annuler » rend la tranche et ses cases");

  // --- 4. « Mes mesures » : les trois axes, et ce qu'ils portent -----------
  await page.goto(`${BASE}/reglages/prix/mesures`, { waitUntil: "networkidle" });
  const mesures = await page.locator("body").innerText();
  // « Hauteurs de fût » depuis le 29 septembre 2026 : la fente se chiffre au fût.
  for (const bloc of ["Diamètres", "Hauteurs de fût", "Façons d'abattre"]) {
    assert.ok(mesures.includes(bloc), `« ${bloc} » manque à l'écran des mesures.`);
  }
  assert.match(mesures, /Sert à \d+ grilles?/, "L'écran ne dit pas à quelles grilles un axe sert.");
  assert.ok(/\bvide\b/.test(mesures), "Aucune tranche n'annonce ce qu'elle porte.");
  console.log("  ✓ « Mes mesures » montre les trois axes et ce qu'ils portent");

  // Une façon d'abattre ajoutée ici doit apparaître dans « Mes prix ».
  await page.getByRole("button", { name: "Ajouter une façon" }).click();
  const nomFacon = `Par câble ${Date.now()}`;
  await page.getByLabel("Nom de la façon d'abattre").fill(nomFacon);
  await page.getByRole("button", { name: "Ajouter", exact: true }).click();
  await page.getByText(nomFacon).first().waitFor({ state: "visible", timeout: 10_000 });

  await page.goto(`${BASE}/reglages/prix`, { waitUntil: "networkidle" });
  assert.equal((await axesVus(page)).facons, FACONS + 1, "La façon ajoutée dans « Mes mesures » n'a pas sa rangée.");
  assert.ok(
    (await page.locator("body").innerText()).includes(nomFacon),
    "La façon ajoutée dans « Mes mesures » n'apparaît pas dans « Mes prix »."
  );
  console.log("  ✓ une façon d'abattre ajoutée arrive dans la grille d'abattage");

  // --- 5. Un travail entier, et la limite dite ----------------------------
  const nomTravail = `Broyer ${Date.now()}`;
  await page.getByRole("button", { name: "Ajouter un travail" }).click();
  await page.getByLabel("Nom du travail").fill(nomTravail);
  await page.getByRole("radio", { name: /Par diamètre/ }).click();
  await page.getByRole("button", { name: "Ajouter ce travail" }).click();
  await page.getByRole("heading", { name: nomTravail }).waitFor({ state: "visible", timeout: 10_000 });

  assert.equal(
    await paquet(page, nomTravail).getByRole("button", { name: CASE }).count(),
    DIAMETRES,
    "Un travail « par diamètre » n'a pas une case par diamètre."
  );
  // **La limite, dite plutôt que découverte sur un devis.** Le chiffrage ne sait
  // pas retrouver « le broyage » dans une note vocale.
  assert.ok(
    (await page.locator("body").innerText()).includes("ne reconnaît pas encore ce travail dans une dictée"),
    "L'écran laisse croire que Cause chiffrera ce travail tout seul depuis une dictée."
  );
  console.log("  ✓ un travail entier s'ajoute, et l'écran dit ce que Cause n'en fera pas");

  // --- Ne rien laisser derrière, et le VÉRIFIER ---------------------------
  // Le retrait ne s'écrit qu'à la fermeture du tiroir : on l'attend.
  await page.getByRole("button", { name: `Retirer le travail ${nomTravail}` }).click();
  await tiroirOuvert(page).waitFor({ state: "detached", timeout: 20_000 });
  const facon = page.getByRole("button", { name: new RegExp(`^${nomFacon} `) });
  await facon.click();
  await page.locator("li", { has: facon }).last().getByRole("button", { name: "Retirer cette façon" }).click();
  await tiroirOuvert(page).waitFor({ state: "detached", timeout: 20_000 });

  await page.reload({ waitUntil: "networkidle" });
  assert.deepEqual(
    await axesVus(page),
    { diametres: DIAMETRES, facons: FACONS },
    "La suite a laissé une tranche derrière elle."
  );
  assert.equal(await page.getByRole("heading", { name: nomTravail }).count(), 0, "La suite a laissé un travail derrière elle.");
  console.log("  ✓ l'écran est rendu tel qu'il a été trouvé");

  await contexte.close();
  await navigateur.close();
  console.log("\n✅ Les cases s'ajoutent, se retirent, et rien ne part en silence.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
