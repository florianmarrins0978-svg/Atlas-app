import assert from "node:assert/strict";
import { LARGEUR_MIN, largeurSurSesCoins, type Coins } from "../src/lib/redresser-ticket";
import { SUIVI_VIERGE, TENIR_MS, jugerUneImage, priseGardee, priseJetee, type SuiviDuTicket } from "../src/lib/viseur-du-ticket";

// LE SCAN AUTOMATIQUE : quand le viseur se déclenche seul (sa planche du 21
// décembre 2026, `appli/soignee/ticket-scan-automatique.html`). Des coins
// FABRIQUÉS, dans une image analysée de 360 × 640 ; l'échelle 3 ramène aux
// pixels d'une caméra de 1080 × 1920. Les cas qui comptent le plus sont ceux où
// il doit S'ABSTENIR : un déclic de trop envoie un ticket illisible.

let passed = 0;
let failed = 0;
function test(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`✅ ${nom}`);
    passed++;
  } catch (err) {
    console.error(`❌ ${nom}`);
    console.error(`   ${err instanceof Error ? err.message : err}`);
    failed++;
  }
}

const IMAGE = { largeur: 360, hauteur: 640 };
const ECHELLE = 3;
/** Un ticket de `l` pixels de large (dans l'image analysée), décalé de `dx`. */
function ticket(l: number, dx = 0): Coins {
  const x = 180 - l / 2 + dx;
  return [
    [x, 60],
    [x + l, 60],
    [x + l, 580],
    [x, 580],
  ];
}
const GRAND = ticket(260); // 780 px dans la caméra
const sur = (coins: Coins) => ({ coins, sur: true });

/** Plusieurs images à la suite, toutes les 120 ms ; rend la dernière jugée. */
function suite(images: Array<{ coins: Coins; sur: boolean } | null>, depart: SuiviDuTicket = SUIVI_VIERGE, t0 = 1000) {
  let suivi = depart;
  let j = jugerUneImage(suivi, images[0] ?? null, IMAGE, ECHELLE, t0);
  for (let i = 0; i < images.length; i++) {
    j = jugerUneImage(suivi, images[i] ?? null, IMAGE, ECHELLE, t0 + i * 120);
    suivi = j.suivi;
  }
  return j;
}

test("un ticket sûr, assez grand, tenu immobile : le déclic vient après le temps d'immobilité, pas avant", () => {
  const images = Array.from({ length: 8 }, () => sur(GRAND));
  // La première image ne fait que poser la référence : l'immobilité se compte
  // à partir de la deuxième.
  const avant = suite(images.slice(0, 6)); // 480 ms tenues
  assert.equal(avant.declencher, false);
  assert.equal(avant.indice, "Ne bougez plus");
  assert.ok(Math.abs(avant.progression - 480 / TENIR_MS) < 1e-9, `progression ${avant.progression}`);
  const apres = suite(images); // 720 ms tenues
  assert.equal(apres.declencher, true);
  assert.equal(apres.progression, 1);
  assert.ok(6 * 120 >= TENIR_MS);
});

test("rien de trouvé : « Montrez le ticket », et l'immobilité repart de zéro", () => {
  const j = suite([sur(GRAND), sur(GRAND), sur(GRAND), null]);
  assert.equal(j.indice, "Montrez le ticket");
  assert.equal(j.declencher, false);
  assert.equal(j.suivi.immobileDepuis, null);
  assert.equal(j.suivi.precedent, null);
});

test("un ticket dont il doute ne déclenche jamais, même tenu longtemps", () => {
  const j = suite(Array.from({ length: 20 }, () => ({ coins: GRAND, sur: false })));
  assert.equal(j.declencher, false);
  assert.equal(j.indice, "Montrez le ticket");
});

test("trop loin : « Plus près », mesuré dans les pixels de la caméra, comme sur une photo", () => {
  const petit = ticket(Math.floor(LARGEUR_MIN / ECHELLE) - 2);
  assert.ok(largeurSurSesCoins(petit) * ECHELLE < LARGEUR_MIN);
  const j = suite(Array.from({ length: 20 }, () => sur(petit)));
  assert.equal(j.indice, "Plus près");
  assert.equal(j.declencher, false);
  // Juste à la largeur exigée : il se déclenche.
  const juste = ticket(Math.ceil(LARGEUR_MIN / ECHELLE));
  assert.equal(suite(Array.from({ length: 8 }, () => sur(juste))).declencher, true);
});

test("un téléphone qui bouge ne déclenche pas ; il se déclenche une fois tenu", () => {
  const tremble = Array.from({ length: 20 }, (_, i) => sur(ticket(260, i % 2 ? 12 : -12)));
  const j = suite(tremble);
  assert.equal(j.indice, "Ne bougez plus");
  assert.equal(j.declencher, false);
  assert.equal(j.progression, 0);
  // Un léger frémissement (moins de 2 % de la diagonale) ne remet pas le compte à zéro.
  const fremit = Array.from({ length: 8 }, (_, i) => sur(ticket(260, i % 2 ? 2 : -2)));
  assert.equal(suite(fremit).declencher, true);
});

test("une prise automatique floue jetée : le compte repart, et il dit « Plus de lumière » deux secondes", () => {
  const tenu = suite(Array.from({ length: 8 }, () => sur(GRAND)));
  assert.equal(tenu.declencher, true);
  const t = 1000 + 7 * 120;
  const jete = priseJetee(tenu.suivi, true, t);
  assert.equal(jete.immobileDepuis, null);
  const juste = jugerUneImage(jete, sur(GRAND), IMAGE, ECHELLE, t + 120);
  assert.equal(juste.indice, "Plus de lumière");
  assert.equal(juste.declencher, false, "il redéclenche aussitôt, sans attendre l'immobilité");
  assert.equal(jugerUneImage(juste.suivi, sur(GRAND), IMAGE, ECHELLE, t + 2200).indice, "Ne bougez plus");
  // Jetée parce qu'il doutait en pleine finesse : il ne parle pas de lumière.
  assert.equal(jugerUneImage(priseJetee(tenu.suivi, false, t), sur(GRAND), IMAGE, ECHELLE, t + 120).indice, "Ne bougez plus");
});

test("seule une prise sûre part seule ; voulue à la main, même pendant un essai automatique, elle est toujours montrée", () => {
  assert.equal(priseGardee("sure", false), true);
  for (const prise of ["floue", "doute", "telle-quelle"] as const) {
    assert.equal(priseGardee(prise, false), false, `une prise ${prise} part seule`);
    assert.equal(priseGardee(prise, true), true, `une prise ${prise} voulue à la main est jetée`);
  }
});

console.log(`\n${passed} réussi(s), ${failed} échoué(s)`);
if (failed > 0) process.exit(1);
