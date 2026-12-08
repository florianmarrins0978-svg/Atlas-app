/* =======================================================================
   Une seule barre de recherche : celle de l'appli.

   **Sa règle du 22 septembre 2026** (`src/components/atlas/ChampRecherche.tsx`,
   planche `appli/la-recherche-soulignee.html`) : *« change-le moi partout où
   il y a la possibilité de rechercher »*. Aucune boîte, la loupe au trait dans
   l'or, un filet dessous qui passe à l'or quand on écrit.

   **Redite le 1er novembre 2026**, devant une planche qui l'avait remise en
   boîte : *« je veux vraiment garder la même que celle dans l'application.
   Et ça doit être une règle. »* Elle vivait dans le commentaire d'un
   composant, donc nulle part où une session la lit avant de dessiner.

   **Deux moitiés, parce qu'elle a été cassée des deux côtés :**

   | | ce qui est refusé |
   |---|---|
   | l'appli (`src/`) | un champ `type="search"` ou `inputMode="search"` hors de `ChampRecherche.tsx` |
   | les planches (`appli/soignee/`) | un champ de recherche hors de `.champ-recherche` (la barre du kit) et hors de la barre de l'appli figée telle quelle, ou mis dans une case en boîte |

   **Deux écrans y échappaient le 1er novembre** (la feuille des pièces
   d'arrosage, la liste des fiches de sécurité) : passés sur `ChampRecherche`
   le même jour, sur son « oui ». La liste est vide, et une exception qui
   s'y ajouterait ferait reculer sa règle.
   ======================================================================= */
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { sansCommentaires } from "./_sans-commentaires";

const RACINE = path.join(__dirname, "..");
const LE_CHAMP = "src/components/atlas/ChampRecherche.tsx";

/** Ce qui y échappe encore, chacun avec sa raison. Elle ne doit que raccourcir. */
const ECHAPPENT_ENCORE: Record<string, string> = {};

const CHAMP_DE_RECHERCHE_TSX = /\b(?:type="search"|inputMode="search")/;

/** La classe que ChampRecherche pose sur son champ, et lui seul (un cas le vérifie). */
const CLASSE_DE_LA_BARRE = /\batlas-recherche\b/;

function fichiers(dossier: string, extension: string): string[] {
  const sortie: string[] = [];
  for (const nom of readdirSync(dossier)) {
    const chemin = path.join(dossier, nom);
    if (statSync(chemin).isDirectory()) sortie.push(...fichiers(chemin, extension));
    else if (nom.endsWith(extension)) sortie.push(chemin);
  }
  return sortie;
}

/** Les écrans qui dessinent leur propre champ de recherche, hors du composant. */
function rechercheshorsDuComposant(): string[] {
  return fichiers(path.join(RACINE, "src"), ".tsx")
    .map((f) => path.relative(RACINE, f).split(path.sep).join("/"))
    .filter((relatif) => relatif !== LE_CHAMP)
    .filter((relatif) => sansCommentaires(readFileSync(path.join(RACINE, relatif), "utf8")).some((l) => CHAMP_DE_RECHERCHE_TSX.test(l)));
}

/**
 * Dans une planche, chaque champ de recherche doit être DANS la barre du kit,
 * ou être la barre de l'appli elle-même.
 * Un champ de recherche se reconnaît à ce qu'il annonce : `type="search"`,
 * `inputmode="search"`, ou un nom qui commence par « Chercher ».
 *
 * **La barre de l'appli, figée, est la règle elle-même** (8 décembre 2026).
 * Une planche qui change un écran existant se pose sur le vrai écran
 * (`CLAUDE.md` §3 quinquies) : `figer.mjs` recopie alors le DOM que peint
 * ChampRecherche, sans la classe `.champ-recherche` du kit. Le contrôle
 * refusait donc les planches les plus fidèles à sa règle, et laissait `main`
 * rouge. Elle se reconnaît à sa classe, que ChampRecherche est seule à poser.
 */
export function recherchesHorsDeLaBarre(html: string): string[] {
  const fautes: string[] = [];
  const entrees = html.matchAll(/<input\b[^>]*>/g);
  for (const m of entrees) {
    const balise = m[0];
    const recherche =
      /\btype="search"/.test(balise) ||
      /\binputmode="search"/i.test(balise) ||
      /\b(?:aria-label|placeholder)="Chercher/.test(balise);
    if (!recherche) continue;
    const avant = html.slice(0, m.index ?? 0);
    const ouverture = avant.lastIndexOf('class="champ-recherche');
    const fermeture = Math.max(avant.lastIndexOf("</div>"), avant.lastIndexOf("</label>"));
    const classe = /\bclass="([^"]*)"/.exec(balise)?.[1] ?? "";
    const dansLaBarre = (ouverture >= 0 && ouverture > fermeture) || CLASSE_DE_LA_BARRE.test(classe);
    const enBoite = /\bclass="[^"]*\b(?:champ-saisie|case-saisie)\b/.test(balise);
    if (!dansLaBarre || enBoite) fautes.push(balise.slice(0, 120));
  }
  return fautes;
}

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

console.log("=== Une seule barre de recherche : celle de l'appli ===\n");

cas("le contrôle des planches sait rougir : la boîte du 31 octobre est refusée", () => {
  const boite =
    '<label class="cherche"><svg class="ico"><use href="#i-recherche"/></svg><input class="champ-saisie" placeholder="Un nom de client" aria-label="Chercher un client"></label>';
  assert.equal(recherchesHorsDeLaBarre(boite).length, 1, "la planche en boîte du 31 octobre passait : le contrôle ne voit rien");
  const juste =
    '<div class="champ-recherche"><svg class="ico"><use href="#i-loupe"/></svg><input type="text" inputmode="search" placeholder="Un nom de client" aria-label="Chercher un client"></div>';
  assert.equal(recherchesHorsDeLaBarre(juste).length, 0, "la barre du kit est refusée : le contrôle accuse à tort");
});

cas("la barre de l'appli, figée telle quelle dans une planche, est acceptée", () => {
  // Recopiée de appli/soignee/ajouter-au-jour.html : ce que `figer.mjs` rend
  // de ChampRecherche quand il fige le vrai planning.
  const figee =
    '<div class="relative flex items-center gap-[12px] border-b-[1.5px] border-[color:var(--atlas-muted,#8a8578)] focus-within:border-[color:var(--atlas-or,#B98B47)] mt-2"><svg aria-hidden="true" width="21" height="21" viewBox="0 0 20 20" fill="none" stroke="var(--atlas-or, #B98B47)" stroke-width="1.5" class="pointer-events-none flex-none"><circle cx="8.2" cy="8.2" r="6.2"></circle><path d="M12.8 12.8L18 18" stroke-linecap="round"></path></svg><input inputmode="search" autocomplete="off" placeholder="Nom du client" aria-label="Nom du client" data-atlas="nom-du-client" class="atlas-recherche min-w-0 flex-1 border-0 bg-transparent py-[11px] outline-none" type="text" value=""></div>';
  assert.equal(recherchesHorsDeLaBarre(figee).length, 0, "la vraie barre de l'appli, figée dans une planche, est refusée : le contrôle accuse à tort");
});

cas("seule ChampRecherche écrit la classe de la barre de l'appli", () => {
  const ecrivent = fichiers(path.join(RACINE, "src"), ".tsx")
    .map((f) => path.relative(RACINE, f).split(path.sep).join("/"))
    .filter((relatif) => sansCommentaires(readFileSync(path.join(RACINE, relatif), "utf8")).some((l) => CLASSE_DE_LA_BARRE.test(l)));
  assert.deepEqual(
    ecrivent,
    [LE_CHAMP],
    `la classe ${CLASSE_DE_LA_BARRE.source} n'est plus la signature de ChampRecherche (${ecrivent.join(", ") || "personne"}) : une planche figée ne peut plus s'y reconnaître.`
  );
});

cas("la barre de l'appli existe, et le kit des planches la porte", () => {
  const composant = readFileSync(path.join(RACINE, LE_CHAMP), "utf8");
  assert.match(composant, /export function ChampRecherche/, "ChampRecherche a disparu : sur quoi s'aligner ?");
  const kit = readFileSync(path.join(RACINE, "appli/soignee/kit.css"), "utf8");
  assert.match(kit, /\.champ-recherche\s*\{[^}]*border-bottom:\s*1\.5px solid/, "le kit n'a plus la barre de l'appli (.champ-recherche, filet de 1,5 point)");
});

cas("dans l'appli, aucun écran ne dessine sa propre barre", () => {
  const horsDuComposant = rechercheshorsDuComposant();
  const nouveaux = horsDuComposant.filter((f) => !(f in ECHAPPENT_ENCORE));
  assert.deepEqual(
    nouveaux,
    [],
    `ces écrans dessinent leur propre champ de recherche : ${nouveaux.join(", ")}. ` +
      "Ils doivent passer par ChampRecherche (src/components/atlas/ChampRecherche.tsx), sa règle du 22 septembre 2026."
  );
  const gueris = Object.keys(ECHAPPENT_ENCORE).filter((f) => !horsDuComposant.includes(f));
  assert.deepEqual(gueris, [], `ces écrans passent désormais par ChampRecherche : retirez-les de ECHAPPENT_ENCORE (${gueris.join(", ")}).`);
});

cas("dans les planches, chaque recherche est la barre du kit", () => {
  const fautes: string[] = [];
  for (const fichier of fichiers(path.join(RACINE, "appli/soignee"), ".html")) {
    for (const balise of recherchesHorsDeLaBarre(readFileSync(fichier, "utf8"))) {
      fautes.push(`${path.relative(RACINE, fichier)} : ${balise}`);
    }
  }
  assert.deepEqual(fautes, [], "une planche dessine sa propre barre de recherche :\n    " + fautes.join("\n    "));
});

if (Object.keys(ECHAPPENT_ENCORE).length) {
  console.log(`\n  ${Object.keys(ECHAPPENT_ENCORE).length} écran(s) y échappent encore, nommés avec leur raison :`);
  for (const [f, raison] of Object.entries(ECHAPPENT_ENCORE)) console.log(`      ${f} : ${raison}`);
}

console.log(`\n${echecs === 0 ? "✅" : "❌"} Une seule barre de recherche : ${echecs} échec(s).`);
process.exitCode = echecs === 0 ? 0 : 1;
