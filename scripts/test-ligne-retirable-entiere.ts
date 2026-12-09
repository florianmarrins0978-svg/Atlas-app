import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { build } from "esbuild";
import { compile } from "@tailwindcss/node";
import { chromium, type Page } from "playwright";
import { cheminDuNavigateur } from "./_navigateur.mjs";

/**
 * **UNE LIGNE QU'ON PEUT RETIRER SE LIT EN ENTIER, QUELLE QUE SOIT SA HAUTEUR**
 * : sa capture du 8 décembre 2026, *« quand j'écris dans une ligne avec
 * beaucoup de mots, la ligne pour marquer le prix disparaît »*.
 *
 * **La racine.** L'enveloppe `.atlas-ligne` se refermait en animant
 * `max-height` jusqu'à zéro. Pour partir de quelque part, chaque écran lui
 * donnait une hauteur maximale écrite en dur (170 px d'office, 420 sur le
 * devis, 70 ou 64 ailleurs), et elle masquait ce qui dépassait. Sur son devis,
 * trois arbres décrits en douze lignes montaient au-delà des 420 px : la
 * quantité se voyait encore, l'unité, le prix et le montant étaient sous le
 * bord. Aucun chiffre ne pouvait être juste, puisque c'est lui qui écrit.
 *
 * Elle se referme désormais par sa rangée de grille (`1fr` puis `0fr`), qui
 * vaut la hauteur du contenu, quelle qu'elle soit : il n'y a plus de plafond
 * à deviner.
 *
 * Ce contrôle monte `LigneRetirable` avec la vraie feuille compilée depuis
 * `globals.css`, à la largeur de son téléphone, et y pose sa description
 * telle qu'il l'a écrite, puis une rangée « prix » dessous. **Il a été vu
 * rouge** contre l'enveloppe d'avant : 170 px de ligne pour un contenu bien
 * plus haut, le prix caché.
 *
 *   npx tsx scripts/test-ligne-retirable-entiere.ts
 */

const RACINE = path.join(__dirname, "..");

// Sa description du 8 décembre 2026, mot pour mot.
const SA_DESCRIPTION = `Saule pleureur coté fossé
Taille de sélection interne, suppression du bois mort.
Cohabitation  et reduction de certaines branches avec la maison voisine

Saule devant maison:
Taile de sélection interne et suppression bois mort.
Cohabitation avec la maison et la rue.

Eŕable:
Réhausse des couronnes et reduction des branches côté maison`;

const entree = `
import { useState } from "react";
import { createRoot } from "react-dom/client";
import LigneRetirable from "@/components/atlas/LigneRetirable";
function Banc() {
  const [retiree, setRetiree] = useState(false);
  return (
    <div style={{ padding: "0 22px" }}>
      <button data-basculer onClick={() => setRetiree((r) => !r)}>basculer</button>
      <LigneRetirable libelle="la ligne" retiree={retiree} onRetirer={() => setRetiree(true)}>
        <p data-description style={{ whiteSpace: "pre-line", fontSize: 16, lineHeight: 1.45, margin: 0 }}>
          {${JSON.stringify(SA_DESCRIPTION)}}
        </p>
        <div data-prix style={{ height: 44 }}>Prix unitaire HT</div>
      </LigneRetirable>
      <div data-apres>la suite de la page</div>
    </div>
  );
}
createRoot(document.getElementById("racine")).render(<Banc />);
`;

/** Tailwind compilé depuis la feuille de l'application, sur les classes posées à l'écran : la vraie mise en page. */
async function feuilleDeStyle(page: Page): Promise<string> {
  const source = readFileSync(path.join(RACINE, "src/app/globals.css"), "utf8");
  const compilateur = await compile(source, { base: path.join(RACINE, "src/app"), onDependency: () => undefined });
  const classes = await page.evaluate(() =>
    [...document.querySelectorAll("[class]")].flatMap((e) => (e.getAttribute("class") ?? "").split(/\s+/).filter(Boolean))
  );
  return compilateur.build([...new Set(classes)]);
}

function mesures(page: Page) {
  return page.evaluate(() => {
    const enveloppe = document.querySelector<HTMLElement>(".atlas-ligne")!;
    const e = enveloppe.getBoundingClientRect();
    const p = document.querySelector("[data-prix]")!.getBoundingClientRect();
    const d = document.querySelector("[data-description]")!.getBoundingClientRect();
    return {
      hauteur: enveloppe.offsetHeight,
      cache: enveloppe.scrollHeight - enveloppe.clientHeight,
      basDuPrix: p.bottom - e.top,
      description: d.height,
      largeur: d.width,
    };
  });
}

async function eprouver() {
  const paquet = await build({
    stdin: { contents: entree, loader: "tsx", resolveDir: RACINE },
    bundle: true,
    write: false,
    format: "esm",
    jsx: "automatic",
    tsconfig: path.join(RACINE, "tsconfig.json"),
    define: { "process.env.NODE_ENV": '"development"' },
    logLevel: "silent",
  });

  const navigateur = await chromium.launch({ executablePath: cheminDuNavigateur() });
  try {
    const page = await navigateur.newPage({ viewport: { width: 390, height: 664 } });
    const erreurs: string[] = [];
    page.on("pageerror", (e) => erreurs.push(e.message));
    await page.setContent(`<!doctype html><html lang="fr"><body style="margin:0"><div id="racine"></div></body></html>`);
    await page.addScriptTag({ content: paquet.outputFiles[0].text, type: "module" });
    await page.locator("[data-apres]").waitFor({ state: "attached" });
    assert.deepEqual(erreurs, [], "la ligne ne se monte pas");
    await page.addStyleTag({ content: await feuilleDeStyle(page) });

    const debout = await mesures(page);
    // Une mesure sur une description qui ne monte pas ne prouverait rien :
    // sa ligne du 8 décembre tient bien plus de 420 px avec ses chiffres.
    assert.ok(debout.largeur > 200, `la description mesure ${debout.largeur} px de large : la page n'est pas mise en forme`);
    assert.ok(debout.description > 300, `la description ne mesure que ${debout.description} px : rien à conclure`);
    assert.ok(debout.cache <= 1, `l'enveloppe cache ${debout.cache} px de la ligne : le prix est sous le bord`);
    assert.ok(
      debout.basDuPrix <= debout.hauteur + 1,
      `le prix finit à ${Math.round(debout.basDuPrix)} px, l'enveloppe à ${debout.hauteur} : il est coupé`
    );
    console.log(`✓ sa description de douze lignes et le prix dessous se lisent en entier : ${debout.hauteur} px, rien de caché`);

    // Le retrait se fait en mouvement, puis la ligne ne tient plus aucune place.
    await page.click("[data-basculer]");
    const enMouvement = await page.evaluate(
      () => document.querySelector(".atlas-ligne")!.getAnimations({ subtree: false }).length
    );
    assert.ok(enMouvement > 0, "la ligne disparaît d'un coup : la liste saute au lieu de se refermer");
    await page.waitForFunction(() => document.querySelector<HTMLElement>(".atlas-ligne")!.getAnimations().length === 0);
    const retiree = await mesures(page);
    assert.equal(retiree.hauteur, 0, `retirée, la ligne tient encore ${retiree.hauteur} px`);
    console.log("✓ retirée, elle se referme en glissant jusqu'à zéro");

    // « Annuler » : elle revient entière, pas tronquée à une hauteur d'avant.
    await page.click("[data-basculer]");
    await page.waitForFunction(() => document.querySelector<HTMLElement>(".atlas-ligne")!.getAnimations().length === 0);
    const rendue = await mesures(page);
    assert.equal(rendue.hauteur, debout.hauteur, `rendue, la ligne fait ${rendue.hauteur} px au lieu de ${debout.hauteur}`);
    assert.ok(rendue.cache <= 1, `rendue, l'enveloppe cache ${rendue.cache} px`);
    console.log("✓ rendue, elle revient entière");
    assert.deepEqual(erreurs, []);
  } finally {
    await navigateur.close();
  }
}

eprouver().then(
  () => {
    console.log("\n✅ Une ligne qu'on peut retirer se lit en entier.");
    process.exit(0);
  },
  (e) => {
    console.error(`\n❌ ${(e as Error).message}`);
    process.exit(1);
  }
);
