import assert from "node:assert/strict";
import { bandesDuTicket } from "../src/lib/bandes-du-ticket";
import type { ImageRvba } from "../src/lib/redresser-ticket";

// LE TICKET COUPÉ EN BANDES : aucune ligne tranchée, perdue ni doublée, et le
// prix en face de son article. Chaque pixel d'encre porte le numéro de sa ligne
// dans le canal vert, que la règle recopie sans le regarder : on compte donc
// l'encre de chaque ligne, bande par bande.

let echecs = 0;
function cas(nom: string, f: () => void) {
  try {
    f();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

const W = 480;
const LIGNE = 23;

/** Un ticket de `n` lignes ; `trace(t)` est l'écart de la ligne à l'horizontale, `t` allant de -1 (gauche) à 1 (droite). */
function ticket(n: number, trace: (t: number) => number = () => 0): ImageRvba {
  const H = n * LIGNE + 80;
  const data = new Uint8ClampedArray(W * H * 4).fill(255);
  for (let l = 0; l < n; l++)
    for (let x = 0; x < W; x++) {
      const article = x >= 30 && x < 30 + 120 + ((l * 37) % 100) && x % 11 < 8;
      const prix = l % 5 !== 4 && x >= 380 && x < 450 && x % 11 < 8;
      if (!article && !prix) continue;
      for (let v = 0; v < 14; v++) {
        const y = 40 + l * LIGNE + v + Math.round(trace((x / W) * 2 - 1));
        if (y < 0 || y >= H) continue;
        const o = (y * W + x) * 4;
        data[o] = 20;
        data[o + 1] = l;
      }
    }
  return { data, largeur: W, hauteur: H };
}

/** L'encre de chaque ligne : combien de pixels, et la hauteur moyenne de son article et de son prix. */
function encreDe(img: ImageRvba) {
  const lignes = new Map<number, { pixels: number; article: number[]; prix: number[] }>();
  for (let y = 0; y < img.hauteur; y++)
    for (let x = 0; x < img.largeur; x++) {
      const o = (y * img.largeur + x) * 4;
      if (img.data[o]! > 100) continue;
      const l = img.data[o + 1]!;
      if (!lignes.has(l)) lignes.set(l, { pixels: 0, article: [], prix: [] });
      const e = lignes.get(l)!;
      e.pixels++;
      (x < 300 ? e.article : e.prix).push(y);
    }
  return lignes;
}

const moyenne = (t: number[]) => t.reduce((a, b) => a + b, 0) / t.length;

/** Chaque ligne entière dans une seule bande, dans l'ordre, et son prix en face d'elle. */
function verifier(img: ImageRvba, ecartMax: number) {
  const vraies = encreDe(img);
  const bandes = bandesDuTicket(img);
  assert.ok(bandes.length > 1, "ce ticket n'est pas coupé : il ne prouve rien");
  const vues: number[] = [];
  for (const b of bandes)
    for (const [l, e] of [...encreDe(b)].sort((p, q) => moyenne(p[1].article) - moyenne(q[1].article))) {
      vues.push(l);
      assert.equal(e.pixels, vraies.get(l)!.pixels, `la ligne ${l} est tranchée`);
      if (e.prix.length) assert.ok(Math.abs(moyenne(e.article) - moyenne(e.prix)) <= ecartMax, `ligne ${l} : son prix est à ${Math.abs(moyenne(e.article) - moyenne(e.prix)).toFixed(1)} pixels d'elle`);
    }
  assert.deepEqual(vues, [...vraies.keys()].sort((a, b) => a - b), "une ligne manque, double ou change de place");
  return bandes;
}

console.log("=== Le ticket coupé en bandes ===\n");

cas("un ticket court reste entier, à l'octet près", () => {
  const court = ticket(18);
  const bandes = bandesDuTicket(court);
  assert.equal(bandes.length, 1);
  assert.equal(bandes[0], court);
});

cas("un ticket de 160 lignes : chacune entière, une seule fois, dans l'ordre du papier", () => {
  const bandes = verifier(ticket(160), 1);
  for (const b of bandes) assert.ok(b.hauteur <= W * 1.7, `une bande de ${b.hauteur} pixels pour ${W} de large redevient un long ticket`);
});

// Un tiers de ligne d'écart, et l'IA lit en face d'un article le prix du suivant.
cas("un ticket resté de travers : la coupe suit la pente, et le prix revient en face", () => {
  for (const sens of [-1, 1]) verifier(ticket(120, (t) => sens * 7 * t), LIGNE / 5);
});

cas("un ticket gondolé : le creux se remet à plat, l'article et le prix ensemble", () => {
  for (const sens of [-1, 1]) verifier(ticket(120, (t) => sens * 9 * (1 - t * t) + 4 * t), LIGNE / 5);
});

cas("un papier sans aucune encre se coupe sans se plaindre", () => {
  const H = 3000;
  const bandes = bandesDuTicket({ data: new Uint8ClampedArray(W * H * 4).fill(255), largeur: W, hauteur: H });
  assert.ok(bandes.length > 1 && bandes.every((b) => b.data.length === b.largeur * b.hauteur * 4));
});

cas("un ruban démesuré ne part pas en dizaines de bandes", () => {
  const img = { data: new Uint8ClampedArray(60 * 3000 * 4).fill(255), largeur: 60, hauteur: 3000 };
  assert.ok(bandesDuTicket(img).length > 20, "ce ruban ne dépasse aucun plafond : il ne prouve rien");
  assert.equal(bandesDuTicket(img, 20).length, 20);
});

console.log(`\n${echecs === 0 ? "✅" : "❌"} Bandes du ticket — ${echecs} échec(s).`);
if (echecs > 0) process.exit(1);
