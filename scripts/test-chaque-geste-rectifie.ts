import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import * as ts from "typescript";

// ═══════════════════════════════════════════════════════════════════════════
// AUCUN GESTE NE CHANGE UNE LIGNE OU UN TICKET SANS PASSER PAR `enRectifiant`
// ═══════════════════════════════════════════════════════════════════════════
//
// Sa règle du 23 décembre 2026 : « pas de doublon, pas de rustine, tout
// corriger à la racine ». Un dossier arrêté se relit dans les données
// d'aujourd'hui : un geste qui change une entrée arrêtée sans laisser sa trace
// change l'écran et Ma TVA, et aucun FEC (`src/lib/rectifications.ts`).
//
// Chaque écriture des trois tables qui font une entrée se cherche dans l'arbre
// du code ; elle doit se faire dans un geste confié à la trace, ou dans une
// fonction qui n'est appelée que de là.

const TABLES = new Set(["achatsTva", "mouvementsBancaires", "virementsRecus"]);
/** La trace elle-même (`src/server/repositories/rectifications.ts`). */
const RACINE = "enRectifiant";

/** Ce qui ne change l'écriture d'aucune entrée arrêtée, et pourquoi. */
const SANS_EFFET: Record<string, string> = {
  ecarterVirement: "« Non » sur un virement encore à question : arrêté, il attend au 471 avant comme après",
  porterLesAcomptesNotes: "la ligne d'un acompte se lit sous son devis, facture émise ou non (migration 0255)",
};

/** Une écriture ou un appel, et les appels qui l'entourent dans sa fonction : « confié à » l'un d'eux. */
type Trace = { quoi: string; dans: string[] };
type Fonction = { nom: string; fichier: string; ecrit: Trace[]; appelle: Trace[] };

function fonctionsDe(fichier: string, texte: string): Fonction[] {
  const source = ts.createSourceFile(fichier, texte, ts.ScriptTarget.Latest, true, fichier.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const fonctions: Fonction[] = [];
  const lire = (nom: string, corps: ts.Node) => {
    const f: Fonction = { nom, fichier, ecrit: [], appelle: [] };
    const voir = (n: ts.Node, dans: string[]) => {
      let autour = dans;
      if (ts.isCallExpression(n)) {
        if (ts.isIdentifier(n.expression)) {
          f.appelle.push({ quoi: n.expression.text, dans });
          autour = [...dans, n.expression.text];
        } else if (ts.isPropertyAccessExpression(n.expression) && ["update", "delete"].includes(n.expression.name.text)) {
          const table = n.arguments[0];
          if (table && ts.isIdentifier(table) && TABLES.has(table.text)) f.ecrit.push({ quoi: `${n.expression.name.text}(${table.text}) l.${source.getLineAndCharacterOfPosition(n.getStart()).line + 1}`, dans });
        }
      }
      ts.forEachChild(n, (e) => voir(e, autour));
    };
    voir(corps, []);
    fonctions.push(f);
  };
  for (const s of source.statements) {
    if (ts.isFunctionDeclaration(s) && s.name && s.body) lire(s.name.text, s.body);
    if (ts.isVariableStatement(s)) for (const d of s.declarationList.declarations) if (ts.isIdentifier(d.name) && d.initializer) lire(d.name.text, d.initializer);
  }
  return fonctions;
}

/** Les écritures qui échappent à la trace, et les exceptions qui n'en couvrent plus aucune. */
function oublis(fonctions: readonly Fonction[]): { sansTrace: string[]; perimees: string[]; ecritures: number } {
  // Confier un geste à une fonction qui le remet à la trace, c'est l'y confier (`poser`, `surUnAchat`).
  const passages = new Set([RACINE]);
  for (let avant = 0; avant !== passages.size; ) {
    avant = passages.size;
    for (const f of fonctions) if (f.appelle.some((x) => passages.has(x.quoi))) passages.add(f.nom);
  }
  const tenu = (x: Trace, f: Fonction, vus: ReadonlySet<string>): boolean => {
    if (f.nom === RACINE || x.dans.some((d) => passages.has(d))) return true;
    if (vus.has(f.nom)) return false;
    const appels = fonctions.flatMap((g) => (g.nom === f.nom ? [] : g.appelle.filter((y) => y.quoi === f.nom).map((y) => ({ g, y }))));
    return appels.length > 0 && appels.every(({ g, y }) => tenu(y, g, new Set([...vus, f.nom])));
  };
  const ecritures = fonctions.flatMap((f) => f.ecrit.map((x) => ({ f, x })));
  const hors = ecritures.filter(({ f, x }) => !tenu(x, f, new Set()));
  return {
    sansTrace: hors.filter(({ f }) => !(f.nom in SANS_EFFET)).map(({ f, x }) => `${f.fichier} ${f.nom} : ${x.quoi}`),
    perimees: Object.keys(SANS_EFFET).filter((nom) => !hors.some(({ f }) => f.nom === nom)),
    ecritures: ecritures.length,
  };
}

const fichiers = (readdirSync("src", { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f)).map((f) => path.join("src", f));
const toutes = fichiers.flatMap((f) => fonctionsDe(f, readFileSync(f, "utf8")));
const { sansTrace, perimees, ecritures } = oublis(toutes);

assert.ok(ecritures > 10, `${ecritures} écriture(s) trouvée(s) : le contrôle ne lit rien`);
assert.deepEqual(sansTrace, [], "Ces gestes changent une entrée sans passer par `enRectifiant` : un dossier arrêté qui la porte changerait à l'écran, et dans aucun FEC.");
assert.deepEqual(perimees, [], "Ces exceptions ne servent plus à rien.");

// Le contrôle sait échouer : un geste neuf, seul ou derrière un assistant, se voit.
const fautif = fonctionsDe("src/faux.ts", "async function rendreDEssai(tx) { await tx.update(achatsTva).set({}); }\nexport async function geste(tx) { await rendreDEssai(tx); }");
assert.equal(oublis([...toutes, ...fautif]).sansTrace.length, 1, "un geste sans trace passe inaperçu");
const aCote = fonctionsDe("src/faux.ts", "export async function geste(tx) { await lePatronRectifie(tx, ctx, t, () => rien()); await tx.update(achatsTva).set({}); }");
assert.equal(oublis([...toutes, ...aCote]).sansTrace.length, 1, "une écriture à côté de la trace, dans la même fonction, passe inaperçue");
const confie = fonctionsDe("src/faux.ts", "async function rendreDEssai(tx) { await tx.update(achatsTva).set({}); }\nexport function geste(tx) { return lePatronRectifie(tx, ctx, t, () => rendreDEssai(tx)); }");
assert.deepEqual(oublis([...toutes, ...confie]).sansTrace, [], "un geste qui laisse sa trace est accusé");

console.log(`✅ ${ecritures} écritures d'une ligne, d'un ticket ou d'un virement, toutes par la trace d'un dossier arrêté, ${Object.keys(SANS_EFFET).length} exceptions dites.`);
