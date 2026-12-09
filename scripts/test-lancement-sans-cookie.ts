/* =======================================================================
   LE MOT DE PASSE À RETAPER APRÈS AVOIR FERMÉ L'APPLI — la règle, et la
   page qui part vraiment dans le navigateur.

   Sa phrase du 7 décembre 2026 : « je la ferme et je réouvre et il faut que
   je rentre mon mdp à nouveau ». `src/lib/lancement-sans-cookie.ts` dit
   pourquoi. Ce que ce contrôle ne prouve pas : qu'un iPhone rende le cookie
   à la seconde demande. Cela se voit sur son téléphone, et nulle part ailleurs.
   ======================================================================= */
import assert from "node:assert/strict";
import vm from "node:vm";
import {
  CLE_DE_RELANCE,
  DELAI_ENTRE_DEUX_RELANCES_MS,
  pageDeRelance,
  redemanderDepuisLaPage,
  suiteDeLaRelance,
} from "../src/lib/lancement-sans-cookie";

console.log("=== L'ouverture sans cookie ===\n");

// ── 1. Quelles demandes se redemandent ─────────────────────────────────────
const icone = { methode: "GET", site: "none", mode: "navigate", destination: "document" };
assert.equal(redemanderDepuisLaPage(icone), true, "l'icône de l'écran d'accueil, ouverte à froid");
assert.equal(redemanderDepuisLaPage({ ...icone, destination: null }), true, "un navigateur qui ne dit pas la destination");
assert.equal(
  redemanderDepuisLaPage({ ...icone, site: "same-origin" }),
  false,
  "la seconde demande, partie de la page : la porte, sinon elle se redemanderait pour toujours"
);
assert.equal(redemanderDepuisLaPage({ ...icone, site: "cross-site" }), false, "un lien venu d'ailleurs");
assert.equal(redemanderDepuisLaPage({ ...icone, site: null }), false, "un robot, un vieux navigateur");
assert.equal(redemanderDepuisLaPage({ ...icone, mode: "cors" }), false, "une requête de données n'est pas une page");
assert.equal(redemanderDepuisLaPage({ ...icone, methode: "POST" }), false, "un formulaire envoyé ne se rejoue pas");
assert.equal(redemanderDepuisLaPage({ ...icone, destination: "iframe" }), false, "une page dans un cadre");
console.log("✓ seule une page ouverte à froid se redemande");

// ── 2. Jamais deux fois de suite ───────────────────────────────────────────
const T = 5_000_000;
const D = DELAI_ENTRE_DEUX_RELANCES_MS;
assert.equal(suiteDeLaRelance(null, T, D), "relancer", "première fois : on se redemande");
assert.equal(suiteDeLaRelance(T - 200, T, D), "porte", "revenue aussitôt : la porte");
assert.equal(suiteDeLaRelance(T - D, T, D), "porte", "la borne est comprise");
assert.equal(suiteDeLaRelance(T - D - 1, T, D), "relancer", "une autre ouverture, plus tard");
console.log("✓ la page ne se redemande qu'une fois");

// ── 3. Le script de la page, joué comme un navigateur le jouerait ──────────
const page = pageDeRelance("#123456");
const script = page.match(/<script>([\s\S]*)<\/script>/)?.[1];
assert.ok(script, "la page ne porte aucun script : elle ne se redemanderait jamais");
assert.ok(page.includes('<meta http-equiv="refresh" content="0;url=/bienvenue">'), "sans script, la porte");
assert.ok(page.includes("background:#123456"), "le fond demandé, pas un blanc qui éclaire la nuit");

function jouer(depart: Map<string, string> | "refuse", maintenant: number) {
  const allees: string[] = [];
  const stockage =
    depart === "refuse"
      ? {
          getItem: () => {
            throw new Error("SecurityError");
          },
          setItem: () => {
            throw new Error("SecurityError");
          },
        }
      : {
          getItem: (k: string) => depart.get(k) ?? null,
          setItem: (k: string, v: string) => void depart.set(k, v),
        };
  const DateFigee = { now: () => maintenant };
  vm.runInNewContext(script!, {
    sessionStorage: stockage,
    Date: DateFigee,
    Number,
    String,
    location: { href: "https://app.cause.fr/planning", replace: (u: string) => allees.push(u) },
  });
  return allees;
}

const stock = new Map<string, string>();
assert.deepEqual(jouer(stock, T), ["https://app.cause.fr/planning"], "première ouverture : la même page, demandée de nouveau");
assert.equal(stock.get(CLE_DE_RELANCE), String(T), "la page note sa relance");
assert.deepEqual(jouer(stock, T + 300), ["/bienvenue"], "revenue aussitôt : la porte, et pas une boucle");
assert.deepEqual(jouer(stock, T + 300 + D + 1), ["https://app.cause.fr/planning"], "une ouverture plus tard se redemande encore");
assert.deepEqual(jouer("refuse", T), ["/bienvenue"], "sans stockage : la porte, jamais un écran qui tourne");
console.log("✓ la page jouée : une relance, puis la porte");

console.log("\n✅ L'ouverture sans cookie tient.");
