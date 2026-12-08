import assert from "node:assert/strict";
import { lignesParCategorie, tauxANommer } from "../src/lib/reduction-devis";

// UNE SEULE TVA À 10 % SE NOMME COMME DEUX.
//
// **Sa remarque du 7 décembre 2026 :** *« si je crée une nouvelle TVA, une TVA
// à 10 par exemple, que je marque pas de ligne et que j'écris et que ensuite
// j'ajoute de la main d'œuvre, la main d'œuvre ne se met pas juste en dessous
// de ma ligne de TVA. »* L'écran du devis lisait « une seule catégorie » comme
// « la catégorie du devis » : titre tu, « TVA (20 %) » au-dessus d'un montant à
// 10 %, et ses boutons posaient leurs lignes à 20 %. Le geste entier est éprouvé
// par `test-tva-seule-garde-ses-lignes-e2e.ts` ; ici, la règle seule.

const DEVIS = "20.00";
const categoriesDe = (...taux: (string | null)[]) =>
  lignesParCategorie(taux.map((t) => ({ tauxTva: t })), DEVIS);

let echecs = 0;
function cas(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

cas("un devis vide ne nomme rien : son écran d'avant", () => {
  assert.equal(tauxANommer(categoriesDe(), DEVIS), false);
});

cas("toutes les lignes au taux du devis : rien ne se nomme", () => {
  assert.equal(tauxANommer(categoriesDe(null, null), DEVIS), false);
  assert.equal(tauxANommer(categoriesDe("20.00", null), DEVIS), false, "« 20.00 » écrit sur la ligne est le taux du devis");
});

cas("SA CAPTURE : une seule catégorie, à 10 %, se nomme", () => {
  assert.equal(tauxANommer(categoriesDe("10.00"), DEVIS), true);
  assert.equal(tauxANommer(categoriesDe("10.00", "10.00"), DEVIS), true);
});

cas("deux taux se nomment, comme avant", () => {
  assert.equal(tauxANommer(categoriesDe(null, "10.00"), DEVIS), true);
});

cas("le taux du devis s'écrit comme il vient : « 20 », « 20.00 »", () => {
  assert.equal(tauxANommer(categoriesDe(null), "20"), false);
  assert.equal(tauxANommer(categoriesDe("5.50"), "5.5"), false);
});

if (echecs > 0) {
  console.error(`\n✗ ${echecs} cas en échec`);
  process.exit(1);
}
console.log("\n✓ Une seule TVA qui n'est pas celle du devis se nomme.");
