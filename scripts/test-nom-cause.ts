/* =======================================================================
   L'application s'appelle Cause : aucun texte affiché ne dit plus Atlas.

   **Sa demande du 17 novembre 2026 :** *« l'application va s'appeler Cause,
   va modifier partout dans l'application où le mot Atlas apparaît et
   remplace-le par Cause »*.

   **Pourquoi un contrôle plutôt qu'une consigne.** Le dépôt écrit « Atlas »
   dans des milliers de commentaires, et une session qui ajoute un libellé
   recopie le mot qu'elle vient de lire. Sans contrôle, le vieux nom revient
   à l'écran au premier lot d'une autre session, et c'est lui qui le voit.

   **Ce qui reste permis, et pourquoi** (`ARCHITECTURE.md` §581) : les
   commentaires, qui racontent l'histoire ; les noms internes en minuscules
   (`data-atlas`, `atlas_app`, le préfixe `atlas-` des rendez-vous), que le
   mot entier en capitale ne touche pas ; et les conditions générales déjà
   publiées, qui ne changeront que par une version nouvelle acceptée par
   chacun. Une exception se nomme plus bas, avec sa raison.

   **Un nom de fichier qu'il télécharge n'est pas un nom interne** (sa capture
   du 7 décembre 2026, « Mes données » : *« là aussi, il y a marqué Atlas
   encore »*). « atlas-cause-2026-12-06.zip » est en minuscules, et le mot
   entier en capitale ne le voyait pas ; il le lit pourtant, à l'écran et dans
   ses fichiers. Un fichier rangé sur le serveur (`/tmp/atlas-…`) reste
   interne : il commence par un chemin.
   ======================================================================= */
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
// La même lecture sans commentaires que les contrôles des flèches et des
// tirets : deux copies auraient divergé (`CLAUDE.md` §3).
import { sansCommentaires } from "./_sans-commentaires";
import { nomFichierSauvegarde } from "../src/lib/nom-sauvegarde";

const RACINE = path.join(__dirname, "..", "src");
// Les pages que l'appli sert telles quelles, hors de `src/` : la porte y
// renvoie, et il les lit. « ATLAS » est resté dans l'en-tête des conditions
// générales jusqu'au 28 décembre 2026, parce que ce contrôle ne les lisait pas.
const PUBLIC = path.join(__dirname, "..", "public");
// Avec une majuscule ou tout en capitales, jamais en minuscules : `atlas-`,
// `data-atlas` et les noms internes gardent atlas (`ARCHITECTURE.md` §581).
const VIEUX_NOM = /\b(?:Atlas|ATLAS)\b/;
// Un nom de fichier qui arrive chez lui : `atlas-` au début du nom, jusqu'à une
// extension qu'il ouvre. Précédé d'un `/`, c'est un chemin du serveur.
const FICHIER_AU_VIEUX_NOM = /(?<![\/\w])atlas-[^"'`\s]*\.(?:zip|txt|pdf|csv|xlsx?|ics)\b/;

const AUTORISES: { fichier: string; motif?: RegExp; pourquoi: string }[] = [
  {
    fichier: "src/lib/ics.ts",
    motif: /"X-ATLAS-CHANTIER:1"/,
    pourquoi:
      "une propriété technique du rendez-vous envoyé aux agendas, qu'il ne lit jamais : un nom " +
      "interne, qui garde atlas comme `atlas-` et `data-atlas` (`ARCHITECTURE.md` §581)",
  },
  {
    fichier: "src/server/documents-legaux/versions.ts",
    pourquoi:
      "les conditions générales publiées ne se modifient jamais : le nom changera par une " +
      "version nouvelle, que chaque compte acceptera de nouveau (sa décision, TODO.md)",
  },
];

/** Les lignes d'un fichier où le vieux nom se lit hors commentaire. */
function lignesAuVieuxNom(source: string): number[] {
  return sansCommentaires(source).flatMap((ligne, i) =>
    VIEUX_NOM.test(ligne) || FICHIER_AU_VIEUX_NOM.test(ligne) ? [i + 1] : []
  );
}

function fichiers(dossier: string): string[] {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = path.join(dossier, nom);
    if (statSync(chemin).isDirectory()) return fichiers(chemin);
    return /\.(tsx?|js)$/.test(nom) ? [chemin] : [];
  });
}

console.log("=== L'application s'appelle Cause ===\n");

/* **Le contrôle sait échouer** (`CLAUDE.md` §5) : un libellé au vieux nom est
   vu, un commentaire et un nom interne ne le sont pas. */
assert.deepEqual(lignesAuVieuxNom(`const a = 1;\nconst t = "Ouvrir Atlas";`), [2], "un libellé au vieux nom n'est pas vu");
assert.deepEqual(lignesAuVieuxNom(`<p>\n  Atlas prépare le devis…\n</p>`), [2], "un texte d'écran au vieux nom n'est pas vu");
// Le nom tout en capitales : la porte (`/bienvenue`) le portait en grand, et
// le contrôle ne le voyait pas (23 novembre 2026).
assert.deepEqual(lignesAuVieuxNom(`<span>\n  ATLAS\n</span>`), [2], "le vieux nom en capitales n'est pas vu");
assert.deepEqual(lignesAuVieuxNom(`<span class="nom">ATLAS</span>\n<!-- Atlas, hier -->`), [1], "le vieux nom d'une page servie n'est pas vu, ou son commentaire l'est");
assert.deepEqual(lignesAuVieuxNom(`// Atlas range ici\nconst x = 2;`), [], "un commentaire est pris pour un libellé");
assert.deepEqual(lignesAuVieuxNom(`const r = "atlas-" + id; estEvenementAtlas(r);`), [], "un nom interne est pris pour un libellé");
assert.deepEqual(lignesAuVieuxNom("return `atlas-${nom}-${jour}.zip`;"), [1], "le nom de sa sauvegarde n'est pas vu");
assert.deepEqual(lignesAuVieuxNom(`lien.download = "atlas-codes-de-secours.txt";`), [1], "un fichier téléchargé au vieux nom n'est pas vu");
assert.deepEqual(lignesAuVieuxNom(`const F = "/tmp/atlas-mise-a-jour.txt";`), [], "un fichier du serveur est pris pour un fichier à lui");
console.log("✅ Le contrôle sait échouer : un libellé ou un fichier téléchargé au vieux nom est vu, un commentaire, un nom interne et un fichier du serveur ne le sont pas");

const coupables: string[] = [];
let lignesLues = 0;

const pagesServies = readdirSync(PUBLIC).filter((nom) => nom.endsWith(".html")).map((nom) => path.join(PUBLIC, nom));
assert.ok(pagesServies.length >= 2, `seulement ${pagesServies.length} page(s) lue(s) dans public/ : les pages légales manquent`);

for (const chemin of [...fichiers(RACINE), ...pagesServies]) {
  const relatif = path.relative(path.join(__dirname, ".."), chemin).replace(/\\/g, "/");
  const source = readFileSync(chemin, "utf8");
  const lignes = source.split("\n");
  lignesLues += lignes.length;
  for (const n of lignesAuVieuxNom(source)) {
    const permis = AUTORISES.some((a) => a.fichier === relatif && (!a.motif || a.motif.test(lignes[n - 1])));
    if (!permis) coupables.push(`${relatif}:${n}  ${lignes[n - 1].trim()}`);
  }
}

// Une lecture ratée rendrait une liste vide, donc un vert qui ne prouve rien.
assert.ok(lignesLues > 10_000, `seulement ${lignesLues} lignes lues : la lecture de src/ a échoué`);

assert.equal(
  coupables.length,
  0,
  `Le vieux nom est revenu dans un texte de l'appli :\n  ${coupables.join("\n  ")}\n\n` +
    `Écrire Cause. « d'Atlas » devient « de Cause », « qu'Atlas » devient « que Cause ».\n` +
    `Une exception se déclare dans AUTORISES, en haut de ce fichier, avec sa raison.`,
);

console.log(`✅ ${lignesLues.toLocaleString("fr")} lignes lues, aucun texte de l'appli ne dit plus Atlas (${AUTORISES.length} exceptions nommées)`);

/* **Le nom de sa sauvegarde dit Cause, une fois.** Sa capture du 7 décembre
   2026 portait « atlas-cause-2026-12-06.zip » ; son entreprise s'appelle
   Cause, et « cause-cause-… » se lirait comme une faute. */
const JOUR_ESSAI = new Date("2026-12-06T12:00:00Z");
assert.equal(nomFichierSauvegarde("Cause", JOUR_ESSAI), "cause-2026-12-06.zip", "sa sauvegarde ne dit pas Cause une fois");
assert.equal(nomFichierSauvegarde("Eden Nature", JOUR_ESSAI), "cause-eden-nature-2026-12-06.zip", "la sauvegarde d'un autre artisan ne dit pas Cause");
assert.equal(nomFichierSauvegarde("Cause Paysage", JOUR_ESSAI), "cause-paysage-2026-12-06.zip", "le nom de l'appli se répète");
// Le jour du patron : à 0 h 30 le 1er janvier chez lui, Greenwich dit encore le 31.
assert.equal(nomFichierSauvegarde("Cause", new Date("2026-12-31T23:30:00Z")), "cause-2027-01-01.zip", "la sauvegarde porte le jour de Greenwich");
console.log("✅ La sauvegarde s'appelle « cause-… », et la marque ne se répète pas");
