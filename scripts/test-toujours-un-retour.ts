import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

/**
 * TOUJOURS UN RETOUR. Sa règle du 24 décembre 2026 : *« Il faut pouvoir faire
 * marche arrière à chaque fois. »*
 *
 * L'appli installée sur l'écran d'accueil n'a pas de barre de navigateur
 * (`public/manifest.json`, `"display": "standalone"`). Un lien vers un fichier
 * du site y prend la place de l'écran (le .zip d'un client, sa capture du même
 * jour), ou part dans Safari sans la flèche de l'appli (le PDF du 11 septembre).
 * Un fichier s'ouvre donc dans la visionneuse (`adresseDeLaVisionneuse`) ou se
 * range par la feuille de partage (`BoutonTelechargerDocument`).
 *
 * Ce contrôle refuse les trois formes du lien nu : un attribut `download` ; un
 * `target="_blank"` vers une adresse du site ; et, dans la même fenêtre (`<a>`
 * ou `<Link>`), une adresse écrite qui sert un fichier (`/api/…`, ou finie par
 * `/pdf`, `/photo`, `/zip`). Une adresse calculée (`href={fichier}`) ne se lit
 * pas ici : la règle reste à la relecture.
 *
 * **Une exception, nommée** : les pages de la comptable (`src/app/comptable/`),
 * ouvertes par son lien dans un navigateur ordinaire, où l'onglet se ferme ;
 * la visionneuse demande une session de l'appli, qu'elle n'a pas.
 *
 *   npx tsx scripts/test-toujours-un-retour.ts [racine]
 */

const RACINE = path.resolve(process.argv[2] ?? path.join(__dirname, ".."));
const EXCEPTION = `src${path.sep}app${path.sep}comptable${path.sep}`;

function fichiers(dossier: string): string[] {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = path.join(dossier, nom);
    if (statSync(chemin).isDirectory()) return fichiers(chemin);
    return /\.tsx$/.test(nom) ? [chemin] : [];
  });
}

/** Chaque balise `<a …>` du fichier, avec la ligne où elle s'ouvre. */
function ancres(source: string): { ligne: number; balise: string }[] {
  const trouvees: { ligne: number; balise: string }[] = [];
  for (const m of source.matchAll(/<(?:a|Link)[\s>]/g)) {
    let profondeur = 0;
    let fin = m.index! + 2;
    for (; fin < source.length; fin++) {
      const c = source[fin];
      if (c === "{") profondeur++;
      else if (c === "}") profondeur--;
      else if (c === ">" && profondeur === 0) break;
    }
    trouvees.push({ ligne: source.slice(0, m.index).split("\n").length, balise: source.slice(m.index, fin + 1) });
  }
  return trouvees;
}

const VERS_LE_SITE = /href=(?:"\/[^/]|\{\s*`\/[^/])/;
/** Une adresse écrite du site qui sert un fichier, et non un écran. */
const VERS_UN_FICHIER = /href=(?:"|\{\s*`)\/(?:api\/|[^"`]*\/(?:pdf|photo|zip)(?:["`?/]|$))/;

function faute(balise: string): string | null {
  if (/\sdownload[=\s>]/.test(balise)) return "un lien `download` vers un fichier";
  if (/target="_blank"/.test(balise) && VERS_LE_SITE.test(balise)) return 'un `target="_blank"` vers une adresse du site';
  if (VERS_UN_FICHIER.test(balise)) return "un lien vers un fichier, qui prend la place de l'écran";
  return null;
}

function fautes(racine: string): string[] {
  const src = path.join(racine, "src");
  return fichiers(src).flatMap((chemin) => {
    const relatif = path.relative(racine, chemin);
    if (relatif.startsWith(EXCEPTION)) return [];
    const source = readFileSync(chemin, "utf8");
    return ancres(source).flatMap(({ ligne, balise }) => {
      const quoi = faute(balise);
      return quoi ? [`${relatif}:${ligne} : ${quoi}`] : [];
    });
  });
}

// Le contrôle doit savoir échouer (`CLAUDE.md` §5) : les formes qu'il refuse.
const essai = (balise: string) => ancres(balise).some(({ balise: b }) => faute(b) !== null);
assert.ok(essai(`<a href={\`/api/clients/\${id}/dossier\`} download={nom}>Tout télécharger</a>`), "un lien `download` passe");
assert.ok(essai(`<a href={\`/reglages/vehicules/\${id}/document/\${n}\`} target="_blank" rel="noopener">Voir</a>`), "un `_blank` vers le site passe");
assert.ok(essai(`<a href="/termines/x/photo" target="_blank">Ouvrir</a>`), "un `_blank` vers une adresse écrite passe");
assert.ok(essai(`<a href={\`/api/clients/\${id}/dossier\`}>Tout télécharger</a>`), "un lien vers un fichier, dans la même fenêtre, passe");
assert.ok(essai(`<Link href={\`/termines/comptable/bilans/\${b.id}/photo\`}>Ouvrir</Link>`), "un `<Link>` vers une photo passe");
assert.ok(!essai(`<Link href={adresseDeLaVisionneuse(f, { titre })}>Ouvrir</Link>`), "la visionneuse est refusée à tort");
assert.ok(!essai(`<Link href={\`/chantiers/\${id}/export\`}>Exporter</Link>`), "un écran est refusé à tort");
assert.ok(!essai(`<a href={plan} target="_blank" rel="noopener noreferrer">Plans</a>`), "un lien vers Plans est refusé à tort");
assert.ok(!essai(`<a href="https://www.legifrance.gouv.fr/" target="_blank">Légifrance</a>`), "un site extérieur est refusé à tort");
assert.ok(!essai(`<a href={\`tel:\${t}\`}>Appeler</a>`), "un appel est refusé à tort");

const trouvees = fautes(RACINE);
const lus = fichiers(path.join(RACINE, "src")).length;
assert.ok(lus > 100, `seulement ${lus} fichiers lus sous src/ : la mesure ne conclut pas`);
if (trouvees.length) {
  console.error(`❌ ${trouvees.length} fichier(s) remis au navigateur sans retour :\n  ${trouvees.join("\n  ")}`);
  console.error("   Un fichier s'ouvre dans la visionneuse (`adresseDeLaVisionneuse`) ou se range par `BoutonTelechargerDocument`.");
  process.exit(1);
}
console.log(`✅ ${lus} écrans lus : aucun fichier remis au navigateur sans retour.`);
