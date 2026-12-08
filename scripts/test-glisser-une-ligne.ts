import assert from "node:assert/strict";
import { categoriesPendantLeGlisse, poserLaLigneGlissee } from "../src/lib/glisser-une-ligne";
import { lignesParCategorie } from "../src/lib/reduction-devis";

// GLISSER UNE LIGNE DU DEVIS : OÙ ELLE SE POSE, ET À QUEL TAUX.
//
// **Sa demande du 7 décembre 2026 :** *« si on reste appuyé sur les lignes du
// devis, qu'on puisse les déplacer… je reste appuyé sur la ligne du milieu et
// hop, je peux la slider en bas ou en haut »*. Il a choisi la B de la planche
// (`appli/devis-glisser-une-ligne.html`) : la ligne peut aussi passer dans
// l'autre TVA. L'écran et le serveur posent la ligne par la même règle ; ici,
// la règle seule. Le geste entier : `test-glisser-une-ligne-e2e.ts`.

const DEVIS = "20.00";
type L = { id: string; tauxTva: string | null };
const l = (id: string, tauxTva: string | null = null): L => ({ id, tauxTva });
const ids = (lignes: readonly L[]) => lignes.map((x) => x.id).join(" ");

// Le devis de la planche : trois lignes au taux du devis, une à 10 %.
const devis = [l("taille"), l("debrous"), l("evac"), l("charmilles", "10.00")];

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

cas("SA PHRASE : la ligne du milieu monte en tête de sa TVA", () => {
  const r = poserLaLigneGlissee(devis, "debrous", { taux: "20.00", avant: "taille" }, DEVIS);
  assert.equal(ids(r.lignes), "debrous taille evac charmilles");
  assert.equal(r.change, true);
  assert.equal(r.tauxChange, false);
});

cas("SA PHRASE : la ligne du milieu descend en bas de sa TVA", () => {
  const r = poserLaLigneGlissee(devis, "debrous", { taux: "20.00", avant: null }, DEVIS);
  assert.equal(ids(r.lignes), "taille evac debrous charmilles");
});

cas("reposée à sa place, rien ne s'écrit", () => {
  const r = poserLaLigneGlissee(devis, "debrous", { taux: "20.00", avant: "evac" }, DEVIS);
  assert.equal(r.change, false);
  assert.equal(ids(r.lignes), ids(devis));
});

cas("LA B : elle passe dans l'autre TVA, et prend son taux", () => {
  const r = poserLaLigneGlissee(devis, "evac", { taux: "10.00", avant: null }, DEVIS);
  assert.equal(ids(r.lignes), "taille debrous charmilles evac");
  assert.equal(r.tauxChange, true);
  assert.equal(r.lignes.find((x) => x.id === "evac")!.tauxTva, "10.00");
});

cas("revenue au taux du devis, elle porte « pas de taux », comme deplacerVers", () => {
  const r = poserLaLigneGlissee(devis, "charmilles", { taux: "20.00", avant: "debrous" }, DEVIS);
  assert.equal(ids(r.lignes), "taille charmilles debrous evac");
  assert.equal(r.lignes.find((x) => x.id === "charmilles")!.tauxTva, null);
});

cas("restée dans sa TVA, son taux écrit ne bouge pas (« 20.00 » reste « 20.00 »)", () => {
  const r = poserLaLigneGlissee([l("a", "20.00"), l("b")], "a", { taux: "20.00", avant: null }, DEVIS);
  assert.equal(ids(r.lignes), "b a");
  assert.equal(r.lignes.find((x) => x.id === "b")!.tauxTva, null);
  assert.equal(r.lignes.find((x) => x.id === "a")!.tauxTva, "20.00");
  assert.equal(r.tauxChange, false);
});

cas("L'ORDRE DES TVA NE SE RENVERSE PAS quand la première ligne du devis part", () => {
  // En base, les catégories se rangent par leur première ligne. Rendre l'ordre
  // de l'écran, et pas seulement déplacer une ligne dans la liste, est ce qui
  // garde la TVA à 20 % au-dessus : [taille, debrous→10, evac] aurait mis 10 %
  // devant si l'on avait seulement changé son taux.
  const melange = [l("a"), l("b", "10.00"), l("c")];
  const r = poserLaLigneGlissee(melange, "a", { taux: "10.00", avant: null }, DEVIS);
  assert.deepEqual(lignesParCategorie(r.lignes, DEVIS).map((c) => c.taux), ["20.00", "10.00"]);
  assert.equal(ids(r.lignes), "c b a");
});

cas("la seule ligne d'une TVA la quitte : sa TVA disparaît, rien d'autre ne bouge", () => {
  const r = poserLaLigneGlissee(devis, "charmilles", { taux: "20.00", avant: null }, DEVIS);
  assert.deepEqual(lignesParCategorie(r.lignes, DEVIS).map((c) => c.taux), ["20.00"]);
  assert.equal(ids(r.lignes), "taille debrous evac charmilles");
  assert.equal(r.tauxChange, true);
});

cas("une TVA qui n'existe pas, une ligne inconnue : rien ne bouge", () => {
  assert.equal(poserLaLigneGlissee(devis, "debrous", { taux: "5.50", avant: null }, DEVIS).change, false);
  assert.equal(poserLaLigneGlissee(devis, "fantome", { taux: "20.00", avant: null }, DEVIS).change, false);
});

cas("un repère qui n'est pas dans la TVA visée vaut « au bout »", () => {
  const r = poserLaLigneGlissee(devis, "taille", { taux: "10.00", avant: "evac" }, DEVIS);
  assert.equal(ids(r.lignes), "debrous evac charmilles taille");
});

cas("SANS TVA (franchise, sous-traitance) : elle change de place, jamais de taux", () => {
  // L'écran ne montre alors qu'une catégorie, celle du devis (`lignesDeLaPiece`),
  // même si la feuille des prix garde un 10 % : la ligne se pose dans CET ordre.
  const r = poserLaLigneGlissee(devis, "charmilles", { taux: "20.00", avant: "taille" }, DEVIS, true);
  assert.equal(ids(r.lignes), "charmilles taille debrous evac");
  assert.equal(r.tauxChange, false);
  assert.equal(r.lignes[0]!.tauxTva, "10.00", "le taux de la feuille des prix a été effacé");
});

cas("PENDANT le glissé, une TVA vidée garde sa place à l'écran", () => {
  // Sans cela, la bande de la TVA quittée disparaît sous le doigt, tout ce qui
  // est dessous remonte d'un coup, et la ligne se pose ailleurs que visé.
  const pendant = categoriesPendantLeGlisse(lignesParCategorie(devis, DEVIS), "charmilles", { taux: "20.00", avant: "taille" });
  assert.deepEqual(pendant.map((c) => c.taux), ["20.00", "10.00"]);
  assert.equal(ids(pendant[0]!.lignes), "charmilles taille debrous evac");
  assert.equal(pendant[1]!.lignes.length, 0);
});

if (echecs > 0) {
  console.error(`\n✗ ${echecs} cas en échec`);
  process.exit(1);
}
console.log("\n✓ Une ligne glissée se pose où il l'a lâchée, à la TVA où il l'a posée.");
