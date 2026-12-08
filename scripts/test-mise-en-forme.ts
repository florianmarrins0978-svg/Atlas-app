// LA MISE EN FORME D'UNE DESCRIPTION — sa variante A du 8 décembre 2026.
//
// Éprouve la règle pure (`src/lib/mise-en-forme.ts`), sans base ni
// navigateur : ce qu'une forme a le droit de porter, que le texte gagne
// toujours, et que la case du bandeau se relit comme on la voit.

import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import {
  BLANC_PUR,
  FAMILLES_MISE_EN_FORME,
  NOIR_PUR,
  SES_COULEURS,
  TAILLES_MISE_EN_FORME,
  TOUR_DES_TEINTES,
  VALEUR_DE_PASSAGE,
  formeDuLibelle,
  formeSimple,
  hexaEnTeinte,
  teinteEnHexa,
  lireLaZone,
  lireMiseEnForme,
  styleDuBout,
  texteDeLaForme,
  type NoeudLu,
  type StyleLu,
} from "../src/lib/mise-en-forme";

let echecs = 0;
function cas(nom: string, verifier: () => void) {
  try {
    verifier();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

// Une case du navigateur, en petit : ce que `execCommand` y laisse.
const t = (texte: string): NoeudLu => ({ nodeType: 3, nodeName: "#text", nodeValue: texte, childNodes: [] });
const el = (nom: string, enfants: NoeudLu[] = [], style?: StyleLu, attributs: Record<string, string> = {}): NoeudLu => ({
  nodeType: 1,
  nodeName: nom,
  nodeValue: null,
  childNodes: enfants,
  style,
  getAttribute: (n) => attributs[n] ?? null,
});
const zone = (...enfants: NoeudLu[]) => el("DIV", enfants);

console.log("=== La mise en forme d'une description ===\n");

cas("une forme qui n'habille rien n'est pas gardée : le texte simple suffit", () => {
  assert.equal(lireMiseEnForme({ blocs: [{ bouts: [{ texte: "Taille de haie" }] }] }), null);
  assert.equal(lireMiseEnForme({ blocs: [{ bouts: [{ texte: "Taille", taille: 9 }] }] }), null, "la taille par défaut ne se note pas");
  assert.equal(lireMiseEnForme({ blocs: [] }), null);
});

cas("ce qui n'a pas la forme d'une forme rend null, sans lever", () => {
  for (const brut of [null, undefined, "texte", 12, [], { blocs: "x" }, { blocs: [null] }, { blocs: [{ bouts: [3] }] }, { blocs: [{ bouts: [{ texte: 4 }] }] }])
    assert.equal(lireMiseEnForme(brut), null, JSON.stringify(brut));
  assert.equal(lireMiseEnForme({ blocs: [{ bouts: [{ texte: "a\nb", gras: true }] }] }), null, "un retour à la ligne dans un morceau tricherait sur le texte");
});

cas("seules les valeurs de la liste fermée restent ; le reste se retire sans refuser la ligne", () => {
  const f = lireMiseEnForme({
    blocs: [
      {
        liste: "tableau",
        bouts: [
          { texte: "Élagage", gras: true, couleur: "#B98B47", police: "carlito", taille: 14, lien: "https://x", style: "color:red" },
          { texte: " du saule", gras: "oui", couleur: "red", police: "Comic Sans MS", taille: 13, italique: 1 },
        ],
      },
    ],
  });
  assert.deepEqual(f, {
    blocs: [{ bouts: [{ texte: "Élagage", gras: true, couleur: "#b98b47", police: "carlito", taille: 14 }, { texte: " du saule" }] }],
  });
});

cas("les morceaux voisins de même forme se fondent, les vides partent", () => {
  const f = lireMiseEnForme({ blocs: [{ liste: "puces", bouts: [{ texte: "a", gras: true }, { texte: "", italique: true }, { texte: "b", gras: true }] }] });
  assert.deepEqual(f, { blocs: [{ liste: "puces", bouts: [{ texte: "ab", gras: true }] }] });
});

cas("le texte gagne : une forme dont le texte ne redonne plus le libellé ne s'applique pas", () => {
  const forme = { blocs: [{ bouts: [{ texte: "Élagage", gras: true }] }, { bouts: [] }, { bouts: [{ texte: "du saule" }] }] };
  assert.equal(texteDeLaForme(lireMiseEnForme(forme)!), "Élagage\n\ndu saule");
  assert.ok(formeDuLibelle("Élagage\n\ndu saule", forme), "le même texte : la forme s'applique");
  assert.equal(formeDuLibelle("Élagage du saule pleureur", forme), null, "l'IA a réécrit le libellé : la forme ne s'applique plus");
  assert.equal(formeDuLibelle("Élagage\n\ndu saule", null), null);
});

cas("aucune limite de taille au texte (sa règle du 8 décembre)", () => {
  const long = "branche ".repeat(50_000).trim();
  const f = lireMiseEnForme({ blocs: [{ bouts: [{ texte: long, gras: true }] }] });
  assert.ok(f && texteDeLaForme(f) === long);
});

cas("un envoi forgé de cent mille morceaux est refusé", () => {
  const bouts = Array.from({ length: 100_000 }, (_, i) => ({ texte: "x", gras: i % 2 === 0 ? (true as const) : undefined }));
  assert.equal(lireMiseEnForme({ blocs: [{ bouts }] }), null);
});

cas("la case se relit comme on la voit : gras, italique, souligné, barré, surligné, couleur, police, taille", () => {
  const z = zone(
    el("B", [t("Saule")]),
    t(" "),
    el("I", [t("pleureur")]),
    el("DIV", [
      el("U", [t("côté")]),
      t(" "),
      el("STRIKE", [t("fossé")]),
      el("SPAN", [t("vite")], { backgroundColor: "rgba(185, 139, 71, 0.24)" }),
      el("FONT", [t("or")], undefined, { color: "#b98b47" }),
      el("SPAN", [t("Carlito")], { fontFamily: '"Carlito", sans-serif' }),
      el("SPAN", [t("grand")], { fontSize: "32px" }),
    ])
  );
  const f = lireMiseEnForme(lireLaZone(z))!;
  assert.deepEqual(f.blocs, [
    { bouts: [{ texte: "Saule", gras: true }, { texte: " " }, { texte: "pleureur", italique: true }] },
    {
      bouts: [
        { texte: "côté", souligne: true },
        { texte: " " },
        { texte: "fossé", barre: true },
        { texte: "vite", surligne: true },
        { texte: "or", couleur: "#b98b47" },
        { texte: "Carlito", police: "carlito" },
        { texte: "grand", taille: 18 },
      ],
    },
  ]);
});

cas("les lignes : un <div> par ligne, un <br> seul est une ligne vide, une liste garde ses puces ou ses numéros", () => {
  const z = zone(
    t("Saule"),
    el("DIV", [el("BR")]),
    el("DIV", [t("Érable"), el("BR")]),
    el("UL", [el("LI", [t("tailler")]), el("LI", [t("évacuer")])]),
    el("OL", [el("LI", [el("B", [t("un")])])]),
    el("DIV", [t("fin")])
  );
  const f = lireLaZone(z);
  assert.equal(texteDeLaForme(f), "Saule\n\nÉrable\ntailler\névacuer\nun\nfin");
  assert.deepEqual(
    f.blocs.map((b) => b.liste ?? "-"),
    ["-", "-", "-", "puces", "puces", "numeros", "-"]
  );
});

cas("une case vide se relit en une ligne vide, et un retour à la ligne collé reste une ligne", () => {
  assert.equal(texteDeLaForme(lireLaZone(zone())), "");
  assert.equal(texteDeLaForme(lireLaZone(zone(t("a\nb")))), "a\nb");
});

cas("ce que la liste fermée ne connaît pas se perd, son texte reste", () => {
  const z = zone(el("A", [t("lien")], { color: "javascript:alert(1)" }, { href: "https://x" }), el("IMG"), el("SPAN", [t(" fin")], { fontFamily: "Wingdings" }));
  const f = lireLaZone(z);
  assert.equal(texteDeLaForme(f), "lien fin");
  assert.equal(lireMiseEnForme(f), null);
});

cas("l'effacement se relit : un style « normal » sous un gras le défait", () => {
  const z = zone(el("B", [t("Sa"), el("SPAN", [t("ule")], { fontWeight: "normal" })]));
  assert.deepEqual(lireMiseEnForme(lireLaZone(z))!.blocs[0].bouts, [{ texte: "Sa", gras: true }, { texte: "ule" }]);
});

cas("la taille se relit au point de Word le plus proche, et une taille hors liste se retire", () => {
  for (const pt of TAILLES_MISE_EN_FORME) {
    const z = zone(el("SPAN", [t("x")], { fontSize: `${Math.round(pt * (16 / 9) * 10) / 10}px` }));
    const f = lireMiseEnForme(lireLaZone(z));
    assert.equal(f?.blocs[0].bouts[0].taille, pt === 9 ? undefined : pt, `${pt} points`);
  }
  assert.equal(lireMiseEnForme(lireLaZone(zone(el("SPAN", [t("x")], { fontSize: "100px" })))), null);
});

cas("le style d'un morceau se peint comme la planche : 16 px pour 9 points", () => {
  assert.deepEqual(styleDuBout({ texte: "x", gras: true, souligne: true, barre: true, taille: 18, police: "tinos", couleur: "#6e2433" }), {
    fontWeight: "700",
    textDecorationLine: "underline line-through",
    color: "#6e2433",
    fontFamily: '"Tinos"',
    fontSize: "32px",
  });
});

cas("chaque police du bandeau a ses fichiers, que le PDF embarque et que l'écran reçoit", () => {
  const racine = path.join(__dirname, "..");
  for (const f of FAMILLES_MISE_EN_FORME)
    for (const graisse of [400, 700]) {
      const papier = path.join(racine, "src/server/pdf/polices", `${f.fichier}-${graisse}.ttf`);
      assert.ok(existsSync(papier), `${f.nom} ${graisse} : ${path.relative(racine, papier)} manque, le PDF ne saurait pas l'écrire`);
    }
});

cas("une ligne sans forme se peint en ses lignes de texte, une ligne vide comprise", () => {
  assert.deepEqual(formeSimple("Abattage\n\nÉvacuation"), {
    blocs: [{ bouts: [{ texte: "Abattage" }] }, { bouts: [] }, { bouts: [{ texte: "Évacuation" }] }],
  });
  assert.equal(texteDeLaForme(formeSimple("Abattage\n\nÉvacuation")), "Abattage\n\nÉvacuation");
});

cas("l'arc-en-ciel : une teinte va et revient sans dériver", () => {
  assert.equal(teinteEnHexa(0, 1, 1), "#ff0000");
  assert.equal(teinteEnHexa(120, 1, 1), "#00ff00");
  assert.equal(NOIR_PUR, "#000000");
  assert.equal(BLANC_PUR, "#ffffff");
  assert.equal(TOUR_DES_TEINTES[0], TOUR_DES_TEINTES.at(-1), "le tour des teintes revient au rouge");
  for (const c of SES_COULEURS) {
    const t = hexaEnTeinte(c.hexa);
    assert.equal(teinteEnHexa(t.h, t.s, t.v), c.hexa, `${c.nom} ne revient pas du spectre`);
  }
});

cas("le noir est l'encre : seule couleur sans valeur posée, et la valeur de passage ne se garde jamais", () => {
  assert.deepEqual(SES_COULEURS.filter((c) => c.encre).map((c) => c.nom), ["Noir"]);
  // Si le bandeau oubliait de la retirer, la relecture la garderait : elle
  // doit au moins ne pas être une police de la liste.
  assert.equal(
    lireMiseEnForme({ blocs: [{ bouts: [{ texte: "x", police: VALEUR_DE_PASSAGE.police }] }] }),
    null
  );
});

console.log(`\nLa mise en forme : ${echecs} échec(s).`);
process.exit(echecs > 0 ? 1 : 0);
