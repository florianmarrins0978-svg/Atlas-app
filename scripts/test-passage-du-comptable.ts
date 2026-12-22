import assert from "node:assert/strict";
import {
  SEANCE_MS,
  adresseDeLaNouveaute,
  apresLePassage,
  nouveautesDuClient,
  nouveautesEnMots,
  repereDuPassage,
  situationDeLaNouveaute,
  type Passage,
} from "../src/lib/passage-du-comptable";

// « Nouveau depuis votre passage », chez la comptable (`src/lib/passage-du-comptable.ts`).
// Sa planche du 8 décembre (`appli/soignee/comptable-acces.html`) en est la référence.

let passed = 0;
let failed = 0;
function test(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`✅ ${nom}`);
    passed++;
  } catch (e) {
    console.log(`❌ ${nom}\n   ${e instanceof Error ? e.message : String(e)}`);
    failed++;
  }
}

const H = 60 * 60 * 1000;
const T0 = new Date("2026-12-10T09:00:00Z");
const a = (ms: number) => new Date(T0.getTime() + ms);

test("jamais passée : rien n'est nouveau, et son premier passage ne rend rien de nouveau non plus", () => {
  const jamais: Passage = { dernier: null, precedent: null };
  assert.equal(repereDuPassage(jamais, T0), null);
  const apres = apresLePassage(jamais, T0);
  assert.deepEqual(apres, { dernier: T0, precedent: null });
  assert.equal(repereDuPassage(apres, a(10 * 60 * 1000)), null, "dans la même séance, toujours rien");
  assert.deepEqual(nouveautesDuClient({ repere: null, enCours: { ajoutees: 4, sansPiece: 1 }, dossiers: [{ id: "d", du: "2026-11-01", au: "2026-11-30", arreteLe: T0 }], corrigees: [] }), []);
});

test("la séance suivante voit tout ce qui a bougé depuis la fin de la précédente", () => {
  const p = apresLePassage({ dernier: null, precedent: null }, T0);
  const fin = apresLePassage(p, a(40 * 60 * 1000));
  assert.equal(repereDuPassage(fin, a(30 * H))?.getTime(), a(40 * 60 * 1000).getTime(), "le lendemain : depuis son dernier geste de la veille");
});

test("« Nouveau » reste pendant toute la séance : revenir d'« En cours » ne l'efface pas", () => {
  const veille: Passage = { dernier: a(-20 * H), precedent: a(-30 * H) };
  const ouverte = apresLePassage(veille, T0);
  assert.equal(repereDuPassage(ouverte, T0)?.getTime(), veille.dernier!.getTime());
  const revenue = apresLePassage(ouverte, a(25 * 60 * 1000));
  assert.equal(repereDuPassage(revenue, a(25 * 60 * 1000))?.getTime(), veille.dernier!.getTime(), "toujours depuis la veille");
  const encore = apresLePassage(revenue, a(25 * 60 * 1000 + SEANCE_MS - 1));
  assert.equal(repereDuPassage(encore, a(25 * 60 * 1000 + SEANCE_MS - 1))?.getTime(), veille.dernier!.getTime(), "une séance se prolonge tant qu'elle revient");
});

test("le seuil de la séance : juste avant, la même ; à la seconde, une neuve", () => {
  const p: Passage = { dernier: T0, precedent: a(-5 * H) };
  assert.equal(repereDuPassage(p, a(SEANCE_MS - 1))?.getTime(), a(-5 * H).getTime());
  assert.equal(repereDuPassage(p, a(SEANCE_MS))?.getTime(), T0.getTime());
  assert.deepEqual(apresLePassage(p, a(SEANCE_MS - 1)), { dernier: a(SEANCE_MS - 1), precedent: a(-5 * H) });
  assert.deepEqual(apresLePassage(p, a(SEANCE_MS)), { dernier: a(SEANCE_MS), precedent: T0 });
});

test("sa liste et la page du client disent le même compte : le repère d'avant une ouverture est celui d'après", () => {
  // Mille séquences d'ouvertures au hasard : la liste lit sans écrire, la page
  // écrit ; si les deux règles divergeaient, la liste annoncerait « 2 nouveautés »
  // et la page n'en montrerait qu'une.
  let graine = 7;
  const hasard = () => ((graine = (graine * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  for (let essai = 0; essai < 1000; essai++) {
    let p: Passage = { dernier: null, precedent: null };
    let t = T0.getTime();
    for (let pas = 0; pas < 8; pas++) {
      t += Math.floor(hasard() * 5 * H);
      const quand = new Date(t);
      const avant = repereDuPassage(p, quand);
      p = apresLePassage(p, quand);
      assert.equal(repereDuPassage(p, quand)?.getTime() ?? null, avant?.getTime() ?? null, `essai ${essai}, pas ${pas}`);
    }
  }
});

test("ce qui a bougé : le dossier en cours s'il a reçu des pièces, puis les dossiers arrêtés depuis, le plus récent d'abord", () => {
  const repere = T0;
  const dossiers = [
    { id: "octobre", du: "2026-10-01", au: "2026-10-31", arreteLe: a(2 * H) },
    { id: "septembre", du: "2026-09-01", au: "2026-09-30", arreteLe: a(-1 * H) },
    { id: "novembre", du: "2026-11-01", au: "2026-11-30", arreteLe: a(5 * H) },
    { id: "pile", du: "2026-08-01", au: "2026-08-31", arreteLe: T0 },
  ];
  const n = nouveautesDuClient({ repere, enCours: { ajoutees: 6, sansPiece: 3 }, dossiers, corrigees: [] });
  assert.deepEqual(
    n.map((x) => (x.genre === "arrete" ? x.id : x.genre)),
    ["en-cours", "novembre", "octobre"],
    "arrêté avant ou au repère : déjà vu"
  );
  assert.deepEqual(nouveautesDuClient({ repere, enCours: { ajoutees: 0, sansPiece: 3 }, dossiers: [], corrigees: [] }), [], "des lignes sans pièce, rien d'ajouté : rien de nouveau");
  assert.deepEqual(nouveautesDuClient({ repere, enCours: null, dossiers: [], corrigees: [] }), [], "un client qui ne montre pas son dossier en cours");
});

test("les phrases : un, plusieurs, aucune ligne sans pièce, la date de l'arrêt", () => {
  assert.equal(situationDeLaNouveaute({ genre: "en-cours", ajoutees: 6, sansPiece: 3 }), "6 pièces ajoutées, 3 lignes sans pièce.");
  assert.equal(situationDeLaNouveaute({ genre: "en-cours", ajoutees: 1, sansPiece: 1 }), "1 pièce ajoutée, 1 ligne sans pièce.");
  assert.equal(situationDeLaNouveaute({ genre: "en-cours", ajoutees: 2, sansPiece: 0 }), "2 pièces ajoutées.");
  assert.equal(situationDeLaNouveaute({ genre: "arrete", id: "d", du: "2026-11-01", au: "2026-11-30", arreteLe: new Date("2026-12-03T10:00:00Z") }), "Arrêté le 3 décembre 2026.");
  assert.equal(nouveautesEnMots(2), "2 nouveautés depuis votre passage.");
  assert.equal(nouveautesEnMots(1), "1 nouveauté depuis votre passage.");
  assert.equal(nouveautesEnMots(0), null);
});

test("chaque nouveauté mène où elle se lit : « En cours », ou la carte du dossier dans SON exercice", () => {
  assert.equal(adresseDeLaNouveaute("acc", { genre: "en-cours", ajoutees: 1, sansPiece: 0 }, 12), "/comptable/clients/acc/en-cours");
  const mars = { genre: "arrete" as const, id: "d1", du: "2026-03-01", au: "2026-03-31", arreteLe: T0 };
  const avril = { genre: "arrete" as const, id: "d2", du: "2026-04-01", au: "2026-04-30", arreteLe: T0 };
  assert.equal(adresseDeLaNouveaute("acc", mars, 3), "/comptable/clients/acc?exercice=2026#dossier-d1", "clos le 31 mars : mars finit l'exercice 2026");
  assert.equal(adresseDeLaNouveaute("acc", avril, 3), "/comptable/clients/acc?exercice=2027#dossier-d2", "avril ouvre l'exercice suivant");
  assert.equal(adresseDeLaNouveaute("acc", avril, 12), "/comptable/clients/acc?exercice=2026#dossier-d2");
});

// Sa réponse du 16 décembre 2026 : « Afficher une ligne corrigée depuis votre rejet. »
test("une ligne qu'elle a rejetée, justifiée à nouveau depuis son passage : « 1 ligne corrigée depuis votre rejet. », le plus récent d'abord", () => {
  const corrigee = (justifieLe: Date | null) => ({ verification: { etat: "corrigee" as const, note: "Ticket illisible." }, justifieLe });
  const rejetee = { verification: { etat: "rejete" as const, note: null, avaitValide: false }, justifieLe: a(2 * H) };
  const validee = { verification: { etat: "valide" as const }, justifieLe: a(2 * H) };
  const octobre = { id: "octobre", du: "2026-10-01", au: "2026-10-31" };
  const septembre = { id: "septembre", du: "2026-09-01", au: "2026-09-30" };
  const aout = { id: "aout", du: "2026-08-01", au: "2026-08-31" };
  const n = nouveautesDuClient({
    repere: T0,
    enCours: { ajoutees: 1, sansPiece: 0 },
    dossiers: [{ ...aout, arreteLe: a(1 * H) }],
    corrigees: [
      { ...octobre, lignes: [corrigee(a(1 * H)), corrigee(a(-1 * H)), rejetee, validee] },
      { ...septembre, lignes: [corrigee(a(3 * H)), corrigee(a(2 * H))] },
      // Rejetée encore, ou corrigée avant son passage, ou sa pièce partie : rien de neuf à revoir.
      { ...aout, lignes: [rejetee, corrigee(T0), corrigee(null)] },
    ],
  });
  assert.deepEqual(n, [
    { genre: "en-cours", ajoutees: 1, sansPiece: 0 },
    { genre: "arrete", ...aout, arreteLe: a(1 * H) },
    { genre: "corrigees", ...septembre, lignes: 2 },
    { genre: "corrigees", ...octobre, lignes: 1 },
  ]);
  assert.equal(situationDeLaNouveaute({ genre: "corrigees", ...octobre, lignes: 1 }), "1 ligne corrigée depuis votre rejet.");
  assert.equal(situationDeLaNouveaute({ genre: "corrigees", ...octobre, lignes: 2 }), "2 lignes corrigées depuis votre rejet.");
  // Elle mène là où la ligne se revoit : sa vérification du dossier.
  assert.equal(adresseDeLaNouveaute("acc", { genre: "corrigees", ...octobre, lignes: 1 }, 12), "/comptable/clients/acc/octobre/verifier");
  assert.deepEqual(nouveautesDuClient({ repere: null, enCours: null, dossiers: [], corrigees: [{ ...octobre, lignes: [corrigee(a(1 * H))] }] }), [], "jamais passée : rien de nouveau");
});

console.log(`\n${passed} réussi(s), ${failed} échoué(s)`);
if (failed > 0) process.exit(1);
