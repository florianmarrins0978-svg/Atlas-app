import assert from "node:assert/strict";
import {
  categoriesPendantLeGlisse,
  ecrituresDuGlisse,
  placeSurLaFacture,
  poserLaLigneGlissee,
  poserLaLigneSurLaFacture,
} from "../src/lib/glisser-une-ligne";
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

// ─── LA FACTURE — sa demande du 17 décembre 2026 ──────────────────────────
//
// *« pouvoir déplacer les cases en restant appuyé dessus, en fait il faut
// faire exactement la même chose que pour les devis »*. La même règle, posée
// bloc par bloc : une ligne du devis reste dans « Le devis » et garde son
// taux (le client l'a accepté à ce taux) ; un travail en plus se glisse comme
// une ligne du devis, jusque dans l'autre TVA. Les lignes de l'autre bloc
// gardent leurs places.

type LF = { id: string; tauxTva: string | null; supplement: boolean };
const lf = (id: string, supplement: boolean, tauxTva: string | null = null): LF => ({ id, tauxTva, supplement });
const facture = [
  lf("tonte", false),
  lf("haie", false),
  lf("evac", false),
  lf("souche", true),
  lf("massif", true),
  lf("terre", true, "10.00"),
];
const DUN_DEVIS = { devisId: "devis-1" };
const idsF = (lignes: readonly LF[]) => lignes.map((x) => x.id).join(" ");

cas("FACTURE : une ligne du devis monte en tête du devis, les travaux en plus ne bougent pas", () => {
  const r = poserLaLigneSurLaFacture(facture, DUN_DEVIS, "evac", { taux: "20.00", avant: "tonte" }, DEVIS);
  assert.equal(idsF(r.lignes), "evac tonte haie souche massif terre");
  assert.equal(r.change, true);
  assert.equal(r.tauxChange, false);
});

cas("FACTURE : une ligne du devis ne prend jamais une autre TVA, même lâchée dessus", () => {
  const r = poserLaLigneSurLaFacture(facture, DUN_DEVIS, "tonte", { taux: "10.00", avant: null }, DEVIS);
  assert.equal(r.tauxChange, false);
  assert.equal(r.lignes.find((x) => x.id === "tonte")!.tauxTva, null);
  assert.equal(idsF(r.lignes), "haie evac tonte souche massif terre");
});

cas("FACTURE : une ligne du devis ne passe pas dans « En plus » : un repère d'en face vaut « au bout »", () => {
  const r = poserLaLigneSurLaFacture(facture, DUN_DEVIS, "haie", { taux: "20.00", avant: "massif" }, DEVIS);
  assert.equal(idsF(r.lignes), "tonte evac haie souche massif terre");
  assert.equal(r.lignes.find((x) => x.id === "haie")!.supplement, false, "une ligne du devis est passée « en plus »");
});

cas("FACTURE : un travail en plus ne remonte pas dans « Le devis »", () => {
  const r = poserLaLigneSurLaFacture(facture, DUN_DEVIS, "souche", { taux: "20.00", avant: "tonte" }, DEVIS);
  assert.equal(idsF(r.lignes), "tonte haie evac massif souche terre");
  assert.equal(r.lignes.find((x) => x.id === "souche")!.supplement, true);
});

cas("FACTURE : un travail en plus passe dans l'autre TVA, et prend son taux", () => {
  const r = poserLaLigneSurLaFacture(facture, DUN_DEVIS, "souche", { taux: "10.00", avant: null }, DEVIS);
  assert.equal(idsF(r.lignes), "tonte haie evac massif terre souche");
  assert.equal(r.tauxChange, true);
  assert.equal(r.lignes.find((x) => x.id === "souche")!.tauxTva, "10.00");
  assert.equal(r.lignes.find((x) => x.id === "souche")!.supplement, true, "le travail a quitté « En plus »");
});

cas("FACTURE : les places de l'autre bloc restent, même mêlées dans la liste", () => {
  // En base, une reprise du devis réécrit ses lignes à ses rangs à lui : les
  // deux blocs peuvent s'entrelacer. Seules les places du bloc touché tournent.
  const melee = [lf("a", false), lf("x", true), lf("b", false), lf("y", true)];
  const r = poserLaLigneSurLaFacture(melee, DUN_DEVIS, "b", { taux: "20.00", avant: "a" }, DEVIS);
  assert.equal(idsF(r.lignes), "b x a y");
});

cas("FACTURE SANS DEVIS : toutes ses lignes forment un bloc, et glissent comme sur le devis", () => {
  const directe = [lf("a", false), lf("b", false), lf("c", false, "10.00")];
  const r = poserLaLigneSurLaFacture(directe, { devisId: null }, "b", { taux: "10.00", avant: "c" }, DEVIS);
  assert.equal(idsF(r.lignes), "a b c");
  assert.equal(r.lignes.find((x) => x.id === "b")!.tauxTva, "10.00");
});

cas("FACTURE SANS TVA : la ligne change de place, jamais de taux, quelle que soit la bande visée", () => {
  const sous = [lf("a", true, "0.00"), lf("b", true, "0.00")];
  const r = poserLaLigneSurLaFacture(sous, DUN_DEVIS, "b", { taux: "0.00", avant: "a" }, DEVIS, true);
  assert.equal(idsF(r.lignes), "b a");
  assert.equal(r.tauxChange, false);
  assert.equal(r.lignes[0]!.tauxTva, "0.00");
});

cas("FACTURE : l'écran dessine la ligne du devis à la place que la base écrira", () => {
  // La même correction de la place pour l'écran et pour le serveur : lâchée
  // sur la bande d'une autre TVA, elle se dessine au bout de la sienne.
  const place = placeSurLaFacture(facture, DUN_DEVIS, "tonte", { taux: "10.00", avant: "terre" }, DEVIS);
  assert.deepEqual(place, { taux: "20.00", avant: null });
});

// ─── CE QUE LA BASE ÉCRIT APRÈS LE GLISSÉ — revue du 17 décembre 2026 ──────
// Le devis et la facture recopiaient la même boucle d'écriture : une seule
// règle dit désormais quelle ligne change de rang, et laquelle de taux.

cas("ÉCRITURES : seules les lignes dont le rang change s'écrivent, à leur nouveau rang", () => {
  const avant = [{ id: "a", ordre: 0 }, { id: "b", ordre: 1 }, { id: "c", ordre: 2 }];
  const ecrit = ecrituresDuGlisse(avant, { lignes: [l("a"), l("c"), l("b")], tauxChange: false }, "c");
  assert.deepEqual(ecrit, [{ id: "c", ordre: 1 }, { id: "b", ordre: 2 }]);
});

cas("ÉCRITURES : la ligne posée dans l'autre TVA écrit son taux, même restée à son rang", () => {
  const avant = [{ id: "a", ordre: 0 }, { id: "b", ordre: 1 }];
  const ecrit = ecrituresDuGlisse(avant, { lignes: [l("a"), l("b", "10.00")], tauxChange: true }, "b");
  assert.deepEqual(ecrit, [{ id: "b", ordre: 1, tauxTva: "10.00" }]);
});

cas("ÉCRITURES : revenue au taux du document, le taux s'écrit vide, jamais oublié", () => {
  const avant = [{ id: "a", ordre: 0 }, { id: "b", ordre: 1 }];
  const ecrit = ecrituresDuGlisse(avant, { lignes: [l("b"), l("a")], tauxChange: true }, "b");
  assert.deepEqual(ecrit, [{ id: "b", ordre: 0, tauxTva: null }, { id: "a", ordre: 1 }]);
});

cas("ÉCRITURES : deux lignes au même rang en base reçoivent chacune le leur", () => {
  const avant = [{ id: "a", ordre: 0 }, { id: "b", ordre: 0 }];
  const ecrit = ecrituresDuGlisse(avant, { lignes: [l("a"), l("b")], tauxChange: false }, "a");
  assert.deepEqual(ecrit, [{ id: "b", ordre: 1 }]);
});

if (echecs > 0) {
  console.error(`\n✗ ${echecs} cas en échec`);
  process.exit(1);
}
console.log("\n✓ Une ligne glissée se pose où il l'a lâchée, à la TVA où il l'a posée.");
