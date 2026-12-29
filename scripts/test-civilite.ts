import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import {
  avecCivilite,
  categorieDuClient,
  detacherCivilite,
  ficheAOuvrir,
  pastilleVue,
  porteDejaSonAppellation,
  CIVILITE_PAR_DEFAUT,
  CIVILITES,
} from "../src/lib/civilite";

// **Comment on nomme un client sur un document qui part chez lui.**
//
// ─────────────────────────────────────────────────────────────────────────────
// Le patron, le 13 août 2026, capture de son devis à l'appui : *« il faut qu'il
// y ait écrit monsieur Martins et pas chez Martins »*.
//
// Ce qui est tenu ici n'est pas l'orthographe du mot — il a changé le jour même,
// « Monsieur » puis « Mr. » — mais ce que la civilité ne doit JAMAIS produire :
// « Mr. Mme Roux », « Mr. SARL Untel », ou une civilité posée deux fois sur un
// nom déjà stocké.
//
// **Et le dernier cas est le plus important de tous.** La même règle existe
// deux fois — en TypeScript ici, en SQL dans `drizzle/0036_…` — parce que le
// lanceur de migrations ne sait exécuter que du SQL. `CLAUDE.md` §3 interdit de
// dupliquer une règle, précisément parce que deux copies divergent : faute de
// pouvoir n'en garder qu'une, ce contrôle les **confronte l'une à l'autre** sur
// le même corpus de noms. Le jour où quelqu'un complète une liste sans toucher
// l'autre, il vire au rouge.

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

async function casAsync(nom: string, verifier: () => Promise<void>) {
  try {
    await verifier();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

/**
 * Le corpus, partagé par les deux implémentations.
 *
 * `civilite` dit ce que la fonction doit rendre ; `déjàNommé` dit si le nom
 * porte déjà son appellation — c'est cette seconde colonne que le SQL de la
 * migration doit retrouver, mot pour mot.
 */
const nomme = (n: string) => `${CIVILITE_PAR_DEFAUT} ${n}`;

const CORPUS: { saisi: string; attendu: string }[] = [
  // Le cas du patron, celui de la capture.
  { saisi: "Martins", attendu: nomme("Martins") },
  { saisi: "Bernard", attendu: nomme("Bernard") },
  { saisi: "Rivière", attendu: nomme("Rivière") },
  { saisi: "Jean-Marie Dubois", attendu: nomme("Jean-Marie Dubois") },
  // **« Merlin » commence par un m, et n'est pas un « M. ».** C'est le piège
  // qu'une comparaison de préfixe sans séparateur laisse passer.
  { saisi: "Merlin", attendu: nomme("Merlin") },
  { saisi: "Mathieu Dubois", attendu: nomme("Mathieu Dubois") },
  { saisi: "Meunier", attendu: nomme("Meunier") },
  // Civilités déjà écrites : on n'en pose pas une seconde.
  { saisi: "M. Bernard", attendu: "M. Bernard" },
  { saisi: "Mme Roux", attendu: "Mme Roux" },
  { saisi: "Madame Roux", attendu: "Madame Roux" },
  { saisi: "Monsieur Martins", attendu: "Monsieur Martins" },
  { saisi: "Mr. Martins", attendu: "Mr. Martins" },
  { saisi: "Mlle Petit", attendu: "Mlle Petit" },
  { saisi: "Dr Lemoine", attendu: "Dr Lemoine" },
  { saisi: "Me Fabre", attendu: "Me Fabre" },
  { saisi: "MME ROUX", attendu: "MME ROUX" },
  // Sociétés : on ne dit pas « Monsieur » à une raison sociale.
  { saisi: "SARL Untel", attendu: "SARL Untel" },
  { saisi: "Untel SARL", attendu: "Untel SARL" },
  { saisi: "SCI des Tilleuls", attendu: "SCI des Tilleuls" },
  { saisi: "Mairie de Nantes", attendu: "Mairie de Nantes" },
  { saisi: "Cabinet Léger", attendu: "Cabinet Léger" },
  { saisi: "Copropriété Les Chênes", attendu: "Copropriété Les Chênes" },
];

console.log("=== La civilité : ce qu'elle pose, et ce qu'elle ne pose jamais ===");

for (const { saisi, attendu } of CORPUS) {
  cas(`« ${saisi} » → « ${attendu} »`, () => {
    assert.equal(avecCivilite(saisi), attendu);
  });
}

console.log("\n=== Ce qu'elle ne fait jamais ===");

cas("appliquée deux fois, elle rend la même chose", () => {
  // Cette propriété n'est pas un agrément : la migration pose la civilité sur
  // des noms DÉJÀ EN BASE, et une reprise de migration ne doit pas produire
  // « Monsieur Monsieur Martins ».
  for (const { saisi } of CORPUS) {
    const une = avecCivilite(saisi);
    assert.equal(avecCivilite(une), une, `« ${saisi} » n'est pas stable`);
  }
});

cas("rien n'est fabriqué à partir de rien", () => {
  // Un nom absent ne devient pas « Monsieur » tout court : ce serait une
  // donnée inventée (`CLAUDE.md` §4), et un devis adressé à personne.
  assert.equal(avecCivilite(null), "");
  assert.equal(avecCivilite(undefined), "");
  assert.equal(avecCivilite(""), "");
  assert.equal(avecCivilite("   "), "");
});

cas("le nom saisi survit intact — accents, casse, traits d'union", () => {
  for (const { saisi } of CORPUS) {
    assert.ok(
      avecCivilite(saisi).endsWith(saisi.trim()),
      `« ${saisi} » a été altéré : « ${avecCivilite(saisi)} »`
    );
  }
});

cas("un seul mot posé, et c'est celui qu'on croit", () => {
  const ajout = avecCivilite("Martins").replace("Martins", "").trim();
  assert.equal(ajout, CIVILITE_PAR_DEFAUT);
});

cas("et ce mot est CELUI QU'IL A DEMANDÉ", () => {
  // **Le seul endroit où le mot est écrit en clair, et c'est voulu.** Partout
  // ailleurs les attentes se construisent à partir de la constante, pour qu'un
  // changement de sa part n'ait pas à traverser dix suites. Mais si personne ne
  // l'épingle une fois, la constante peut valoir n'importe quoi et tout reste
  // vert. Le patron, le 13 août 2026 : *« Mr. Martins, pas Monsieur. »*
  assert.equal(CIVILITE_PAR_DEFAUT, "Mr.");
  assert.equal(avecCivilite("Martins"), "Mr. Martins");
});


// ─── Depuis le 13 août au soir, la civilité est CHOISIE ──────────────────────
//
// *« Tu as raison, il faut intégrer une case monsieur-madame. Mais je veux que
// ça soit sous la forme Mr Mme, en cliquable, on choisit au-dessus du nom. »*
//
// Ce qui change : « Mr. » n'est plus une supposition posée sur tout patronyme,
// c'est ce qu'il a touché. Ce qui NE change pas : quand il n'a rien touché, la
// règle du matin s'applique encore — sans quoi tous ses clients existants
// changeraient d'apparence du jour au lendemain.

console.log("\n=== Ce qu'il CHOISIT prime sur ce qu'on devine ===");

cas("« Mme » choisi : la cliente est nommée comme il l'a dit", () => {
  assert.equal(avecCivilite("Roux", "mme"), "Mme Roux");
  assert.equal(avecCivilite("Martins", "mme"), "Mme Martins");
});

cas("« Mr » choisi : le même mot que le défaut, mais assumé cette fois", () => {
  assert.equal(avecCivilite("Martins", "mr"), `${CIVILITES.mr} Martins`);
});

cas("rien de choisi : la règle du matin s'applique encore", () => {
  // **C'est ce qui protège ses clients d'avant.** Le jour où la case est
  // apparue, aucune fiche ne la portait : si l'absence de choix avait effacé la
  // civilité, tous ses devis en cours auraient changé d'en-tête d'un coup.
  assert.equal(avecCivilite("Martins", null), `${CIVILITE_PAR_DEFAUT} Martins`);
  assert.equal(avecCivilite("Martins", undefined), `${CIVILITE_PAR_DEFAUT} Martins`);
  assert.equal(avecCivilite("SARL Untel", null), "SARL Untel");
});

cas("un choix prime sur la DÉTECTION DE SOCIÉTÉ, jamais l'inverse", () => {
  // « Mme Boulangerie du Bourg » : la liste des marqueurs attrape « Boulangerie
  // du Bourg » comme une raison sociale. S'il a touché « Mme », c'est LUI qui a
  // raison — la détection ne comble qu'un silence, elle ne le contredit pas.
  assert.equal(avecCivilite("Ville Dubois", "mme"), "Mme Ville Dubois");
  assert.equal(avecCivilite("Ville Dubois", null), "Ville Dubois");
});

cas("une collectivité sans civilité ne reçoit pas de « Mr. » ; son choix, lui, prime", () => {
  // Sa réponse du 27 décembre 2026 : *« ok, de toute façon il écrira MR si
  // besoin »*. Les mots d'une collectivité (`estUnClientPublic`) retirent le
  // « Mr. » sans toucher à la liste que la migration 0036 partage.
  for (const nom of ["Collège Jules Verne", "Département de Loire-Atlantique", "Lycée Livet", "Hôpital de Nantes", "Conseil départemental de Loire-Atlantique"]) {
    assert.equal(avecCivilite(nom, null), nom, `« ${nom} » reçoit un « Mr. »`);
    assert.equal(avecCivilite(nom, undefined), nom);
    assert.equal(avecCivilite(avecCivilite(nom, null), null), nom, `« ${nom} » n'est pas stable`);
  }
  assert.equal(avecCivilite("Hôpital", "mr"), `${CIVILITES.mr} Hôpital`, "son « Mr » touché ne compte plus");
  assert.equal(avecCivilite("Collège Jules Verne", "public"), "Collège Jules Verne");
  assert.equal(avecCivilite("Martins", null), `${CIVILITE_PAR_DEFAUT} Martins`, "un patronyme a perdu son « Mr. »");
});

cas("un choix ne DOUBLE JAMAIS une civilité déjà écrite", () => {
  // Le piège du jour : les deux questions — « a-t-il déjà sa civilité ? » et
  // « est-ce une société ? » — étaient mêlées dans une seule fonction. Le choix
  // primant sur elle, toucher « Mme » sur « Mme Roux » écrivait « Mme Mme Roux ».
  assert.equal(avecCivilite("Mme Roux", "mme"), "Mme Roux");
  assert.equal(avecCivilite("Mme Roux", "mr"), "Mme Roux");
  assert.equal(avecCivilite("M. Bernard", "mme"), "M. Bernard");
});

cas("un choix reste stable si on l'applique deux fois", () => {
  for (const c of ["mr", "mme"] as const) {
    const une = avecCivilite("Martins", c);
    assert.equal(avecCivilite(une, c), une, `« ${c} » n'est pas stable`);
  }
});

cas("sans nom, un choix ne fabrique personne", () => {
  // « Mme » tout court serait un devis adressé à personne.
  assert.equal(avecCivilite("", "mme"), "");
  assert.equal(avecCivilite(null, "mr"), "");
});

cas("les deux mots sont ceux qu'il a écrits", () => {
  assert.deepEqual(CIVILITES, { mr: "Mr.", mme: "Mme" });
});

// ─── Le mot dicté quitte le nom pour la pastille ─────────────────────────────
//
// **Le patron, le 7 septembre 2026, capture de sa dictée à l'appui.** Il a dit
// « monsieur Ludovic » ; la case du nom portait « Monsieur Ludovic ». *« Il ne
// faut jamais qu'il y ait marqué monsieur, madame ou quoi que ce soit d'autre à
// part le nom dans cette case-là. Mais est-ce que c'est possible que lorsqu'il
// entend monsieur ou madame, il vienne sélectionner tout seul en haut soit le
// monsieur, soit le madame ? »*
//
// Ce qui est tenu ici : le mot est retiré du nom, ET il désigne la bonne
// pastille. Retirer sans désigner perdrait ce qu'il a dit ; désigner sans
// retirer laisserait « Monsieur » partir tel quel sur le devis, là où il écrit
// « Mr. ».

console.log("\n=== Le mot dicté quitte le nom pour la pastille ===");

cas("« Monsieur Ludovic » rend « Ludovic » et la pastille Mr — SON cas", () => {
  assert.deepEqual(detacherCivilite("Monsieur Ludovic"), { nom: "Ludovic", civilite: "mr" });
});

cas("les graphies qu'une transcription écrit vraiment désignent la même pastille", () => {
  for (const dit of ["Monsieur Ludovic", "monsieur ludovic", "M. Ludovic", "Mr Ludovic", "Messieurs Ludovic"]) {
    assert.equal(detacherCivilite(dit).civilite, "mr", `« ${dit} » ne désigne pas « Mr »`);
  }
  for (const dit of ["Madame Roux", "Mme Roux", "MADAME ROUX", "Mademoiselle Roux", "Mlle Roux", "Melle Roux", "Mesdames Roux"]) {
    assert.equal(detacherCivilite(dit).civilite, "mme", `« ${dit} » ne désigne pas « Mme »`);
  }
});

cas("« MM » et « Mm » sont SA Madame, pas les Messieurs de l'usage (3 novembre 2026)", () => {
  // Ses mots : *« MM pour madame ou Mm ou M ou M. »*. L'usage officiel écrit
  // « MM. » pour Messieurs ; sur ses devis, c'est Madame, et c'est sa règle qui
  // lit ses pièces. Avant, « MM. Roux » allumait « Mr ».
  for (const dit of ["MM Roux", "MM. Roux", "Mm Roux", "MM ROUX"]) {
    assert.equal(detacherCivilite(dit).civilite, "mme", `« ${dit} » ne désigne pas « Mme »`);
  }
});

cas("la casse et les accents du nom sont ceux qui ont été dictés", () => {
  // Reconstruire le nom depuis les mots aplatis aurait rendu « riviere ».
  assert.deepEqual(detacherCivilite("Madame Rivière-Le Goff"), {
    nom: "Rivière-Le Goff",
    civilite: "mme",
  });
});

cas("un patronyme qui COMMENCE comme une civilité n'est pas amputé", () => {
  // « Merlin » commence par « m », « Mathieu » par « m » : le contrôle qui
  // regarde les lettres une à une les décapiterait. C'est le mot entier qui
  // compte, et le mot entier seulement.
  for (const nom of ["Merlin", "Mathieu Dubois", "Mmelanie Roux", "Meunier", "Mendes"]) {
    assert.deepEqual(detacherCivilite(nom), { nom, civilite: null }, `« ${nom} » a été amputé`);
  }
});

cas("une civilité au MILIEU du nom reste où elle est", () => {
  assert.deepEqual(detacherCivilite("Jean-Marie Leme"), { nom: "Jean-Marie Leme", civilite: null });
});

cas("« Docteur » et « Maître » quittent le nom SANS allumer de pastille", () => {
  // **Sa décision du 7 septembre 2026**, après que je lui ai livré l'inverse et
  // dit ce qu'elle coûte : *« Docteur et maître ne doivent pas apparaître dans
  // le nom. Seulement les noms de famille ! »*
  //
  // Ce que ça coûte, et qui est assumé : aucune pastille ne les porte, donc le
  // document écrira « Mr. Rivière » — y compris pour une femme médecin. La
  // pastille est à un appui, juste au-dessus, et il relit la fiche.
  //
  // Le contrôle tient les DEUX moitiés : le titre part, et rien ne s'allume à
  // sa place. Un contrôle qui ne dirait que la première laisserait passer une
  // civilité devinée, ce que le dépôt interdit partout ailleurs.
  for (const [dit, attendu] of [
    ["Docteur Rivière", "Rivière"],
    ["Dr Rivière", "Rivière"],
    ["Maître Roux", "Roux"],
    ["Me Roux", "Roux"],
  ] as const) {
    assert.deepEqual(
      detacherCivilite(dit),
      { nom: attendu, civilite: null },
      `« ${dit} » : le titre est resté, ou une pastille a été devinée`
    );
  }
});

cas("une civilité dite SANS nom allume quand même la pastille", () => {
  // « Monsieur, 06 79 98 45 14 » : aucun nom à poser, mais il a dit monsieur.
  assert.deepEqual(detacherCivilite("Monsieur"), { nom: "", civilite: "mr" });
  assert.deepEqual(detacherCivilite(""), { nom: "", civilite: null });
  assert.deepEqual(detacherCivilite(null), { nom: "", civilite: null });
});

cas("ce qui est détaché ici est reposé à l'identique par avecCivilite", () => {
  // **La propriété qui compte vraiment.** Les deux fonctions sont l'inverse
  // l'une de l'autre ; si l'une apprend une graphie que l'autre ignore, un nom
  // dicté ressort sans sa civilité sur le devis. Le contrôle les confronte
  // plutôt que de décrire chacune dans son coin.
  for (const dit of ["Monsieur Ludovic", "Mme Roux", "Mlle Bernard", "M. Martins"]) {
    const { nom, civilite } = detacherCivilite(dit);
    assert.ok(civilite, `« ${dit} » n'a pas rendu de pastille`);
    assert.equal(
      avecCivilite(nom, civilite),
      `${CIVILITES[civilite!]} ${nom}`,
      `« ${dit} » : le nom détaché ne se renomme pas`
    );
  }
});

cas("le contrôle sait échouer : une pastille inventée ne se détache pas", () => {
  // Un contrôle qui n'a jamais échoué ne prouve rien (`AGENTS.md`). « Sieur »
  // n'est dans aucune des deux listes : s'il se détachait, c'est que la
  // reconnaissance devine au lieu de lire.
  assert.deepEqual(detacherCivilite("Sieur Ludovic"), { nom: "Sieur Ludovic", civilite: null });
});

// ─── La fiche s'ouvre sur la pastille que le nom dit ─────────────────────────
//
// Sa réponse du 27 décembre 2026, « Ok pour la A »
// (`appli/soignee/societe-sans-pastille.html`) : « SARL Les Tilleuls » ou
// « Collège Jules Verne » sans pastille s'ouvrent sur « Entreprise » ou
// « Public », leurs cases ouvertes.

cas("une société ou une collectivité sans pastille s'ouvre sur la sienne", () => {
  assert.deepEqual(ficheAOuvrir({ nom: "SARL Les Tilleuls", civilite: null }), { nom: "SARL Les Tilleuls", civilite: "entreprise" });
  assert.deepEqual(ficheAOuvrir({ nom: "Collège Jules Verne", civilite: null }), { nom: "Collège Jules Verne", civilite: "public" });
  assert.deepEqual(ficheAOuvrir({ nom: "Mairie de Rezé", civilite: null }), { nom: "Mairie de Rezé", civilite: "public" });
});

cas("son choix d'abord, puis le titre resté dans le nom ; un particulier reste sans pastille", () => {
  assert.deepEqual(ficheAOuvrir({ nom: "SARL Les Tilleuls", civilite: "mme" }), { nom: "SARL Les Tilleuls", civilite: "mme" });
  assert.deepEqual(ficheAOuvrir({ nom: "M. Bernard", civilite: null }), { nom: "Bernard", civilite: "mr" });
  assert.deepEqual(ficheAOuvrir({ nom: "Madame Roux", civilite: "entreprise" }), { nom: "Roux", civilite: "entreprise" });
  assert.deepEqual(ficheAOuvrir({ nom: "Jean Morel", civilite: null }), { nom: "Jean Morel", civilite: null });
  assert.deepEqual(ficheAOuvrir({ nom: null, civilite: null }), { nom: "", civilite: null });
});

// ─── Pendant qu'il tape le nom ──────────────────────────────────────────────
//
// Sa règle du 29 décembre 2026 : « si il écrit sarl que la pastille s'allume
// en entreprise mais s'il veut la passer sur mr ou mme qu'il puisse ».

cas("tapé, « SARL » allume « Entreprise » ; Mr ou Mme touché reste", () => {
  assert.equal(pastilleVue({ nom: "SARL Leroy", civilite: null }, true), "entreprise");
  assert.equal(pastilleVue({ nom: "SARL ", civilite: null }, true), "entreprise");
  assert.equal(pastilleVue({ nom: "Mairie de Rezé", civilite: null }, false), "public");
  assert.equal(pastilleVue({ nom: "SARL Leroy", civilite: "mr" }, true), "mr");
  assert.equal(pastilleVue({ nom: "SARL Leroy", civilite: "mme" }, false), "mme");
  assert.equal(pastilleVue({ nom: "Bernard", civilite: null }, false), null);
});

cas("le mot qu'il est en train d'écrire ne compte pas, la case quittée il compte", () => {
  for (const debut of ["M", "Sa", "Ville", "Asso", "SARL", "Leroy SARL"]) {
    assert.equal(pastilleVue({ nom: debut, civilite: null }, true), null, `« ${debut} » allume une pastille sous ses doigts`);
  }
  assert.equal(pastilleVue({ nom: "Sabatier", civilite: null }, false), null);
  assert.equal(pastilleVue({ nom: "Villeneuve", civilite: null }, false), null);
  assert.equal(pastilleVue({ nom: "SARL", civilite: null }, false), "entreprise");
  assert.equal(pastilleVue({ nom: "Leroy SARL", civilite: null }, false), "entreprise");
  assert.equal(pastilleVue({ nom: "M. ", civilite: null }, true), "mr");
});

cas("écrire la pastille allumée ne change ni sa catégorie, ni son nom sur les pièces", () => {
  // « Enregistrer » l'écrit : ses pièces doivent rester ce qu'elles étaient.
  const noms = ["SARL Les Tilleuls", "Collège Jules Verne", "Mairie de Rezé", "SAS Démo Bardage", "Communauté de communes du Pays", "EURL Martin", "Jean Morel", "3F Habitat"];
  let allumees = 0;
  for (const nom of noms) {
    const { civilite } = ficheAOuvrir({ nom, civilite: null });
    if (civilite !== null) allumees++;
    assert.equal(categorieDuClient(nom, civilite), categorieDuClient(nom, null), nom);
    assert.equal(avecCivilite(nom, civilite), avecCivilite(nom, null), nom);
  }
  // Une mesure de zéro ne conclut rien : six de ces noms allument leur pastille.
  assert.equal(allumees, 6);
});

// ─── La migration et la fonction disent la même chose ────────────────────────

/**
 * Rejoue les deux conditions de `drizzle/0036_…` — civilité connue, marqueur de
 * société — sur un nom donné, dans PostgreSQL.
 *
 * **Le prédicat n'est pas recopié ici : il est EXTRAIT du fichier de
 * migration.** Recopié, il aurait divergé du jour où quelqu'un corrige la
 * migration — c'est-à-dire que le contrôle serait passé au vert sur une règle
 * qui n'existe plus nulle part.
 */
function predicatDeLaMigration(): string {
  const sql = readFileSync(path.join(__dirname, "..", "drizzle", "0036_monsieur_plutot_que_chez.sql"), "utf-8");
  // Les deux repères sont posés dans la migration EXPRÈS pour cette extraction.
  // Chercher un morceau de code (« AND lower(split_part( ») marchait tant que
  // le SQL ne bougeait pas ; il a bougé le jour même, et l'extraction a rendu
  // un prédicat tronqué dont l'erreur — « syntax error at or near "AS" » —
  // désignait la requête d'appel au lieu de l'extraction.
  const OUVRE = "-- <predicat-civilite>";
  const FERME = "-- </predicat-civilite>";
  const debut = sql.indexOf(OUVRE);
  const fin = sql.indexOf(FERME);
  assert.ok(
    debut > 0 && fin > debut,
    `les repères ${OUVRE} … ${FERME} sont absents de la migration 0036 : ` +
      "le prédicat a été déplacé ou réécrit sans mettre ce contrôle au courant."
  );
  return sql
    .slice(debut + OUVRE.length, fin)
    // Les lignes de commentaire du repère d'ouverture débordent sur la suite.
    .replace(/^[^\n]*\n/, "\n")
    .replaceAll("cl.nom", "$1");
}

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL manquant : ce contrôle confronte le SQL de la migration à la fonction.");
    process.exit(1);
  }
  const pool = new Pool({ connectionString: url });

  console.log("\n=== La migration et la fonction disent la même chose ===");

  const predicat = predicatDeLaMigration();

  await casAsync("les deux implémentations s'accordent sur tout le corpus", async () => {
    const desaccords: string[] = [];
    for (const { saisi } of CORPUS) {
      const { rows } = await pool.query(`SELECT (${predicat}) AS a_nommer`, [saisi]);
      // Le SQL répond « ce nom doit RECEVOIR la civilité » ; la fonction répond
      // l'inverse — d'où la négation, écrite plutôt que sous-entendue.
      const sqlPose = rows[0].a_nommer === true;
      const tsPose = !porteDejaSonAppellation(saisi);
      if (sqlPose !== tsPose) {
        desaccords.push(
          `« ${saisi} » : la migration ${sqlPose ? "pose" : "ne pose pas"} la civilité, ` +
            `la fonction ${tsPose ? "la pose" : "ne la pose pas"}`
        );
      }
    }
    assert.deepEqual(
      desaccords,
      [],
      "Les deux copies de la règle ont divergé :\n      " + desaccords.join("\n      ")
    );
  });

  await casAsync("le contrôle sait échouer : un nom absent des deux listes le montrerait", async () => {
    // **Un contrôle jamais vu rouge ne prouve rien** (`AGENTS.md`). On lui
    // donne ici un nom qu'AUCUNE des deux listes ne connaît : les deux doivent
    // dire « pose la civilité », et l'accord doit donc tenir. Puis un nom
    // qu'une seule liste connaîtrait ferait tomber le cas précédent — c'est ce
    // qu'on vérifie en interrogeant le SQL sur une civilité inventée.
    const { rows } = await pool.query(`SELECT (${predicat}) AS a_nommer`, ["Ziegler"]);
    assert.equal(rows[0].a_nommer, true, "le SQL refuse de nommer un patronyme ordinaire");
    const { rows: r2 } = await pool.query(`SELECT (${predicat}) AS a_nommer`, ["Mme Ziegler"]);
    assert.equal(r2[0].a_nommer, false, "le SQL poserait « Monsieur » devant « Mme »");
  });

  // ─── La migration touche VRAIMENT des lignes ───────────────────────────────
  //
  // **Le contrôle le plus important de ce fichier.** La première version de la
  // migration 0036 était un `UPDATE … FROM …` ordinaire : elle s'est appliquée
  // sans erreur, a rapporté un succès, et **n'a changé aucune ligne**.
  // `chantiers` et `clients` portent la RLS en mode FORCÉ, le propriétaire y
  // compris : sans `app.entreprise_id` posé, aucune ligne n'est visible et
  // l'UPDATE passe dans le vide, sans un mot.
  //
  // Un « 1 migration appliquée » ne prouve donc rien. Ce cas rejoue la migration
  // sur des données à lui, et vérifie le RÉSULTAT.

  console.log("\n=== La migration renomme vraiment, malgré la RLS forcée ===");

  await casAsync("« Chez X » devient la civilité, et rien d'autre ne bouge", async () => {
    // **Les DEUX migrations, dans l'ordre.** La 0036 retire « Chez » et pose
    // « Monsieur » ; la 0037 remplace ce mot par celui qu'il a demandé. Jouer
    // la première seule laisserait croire que la base et le code s'accordent
    // alors qu'ils diraient deux mots différents.
    const sql = ["0036_monsieur_plutot_que_chez.sql", "0037_mr_plutot_que_monsieur.sql"]
      .map((f) => readFileSync(path.join(__dirname, "..", "drizzle", f), "utf-8"))
      .join("\n");
    // **Rejouée sous le rôle qui la joue vraiment**, le propriétaire : sous le
    // verrou de `entreprises` (`ARCHITECTURE.md` §779), `atlas_app` n'en voit
    // aucune sans contexte et la boucle de la migration tournerait à vide, alors que le
    // propriétaire en lit la liste (sa politique de lecture) et n'écrit,
    // comme ici, que sous le contexte que la boucle pose.
    const admin = process.env.DATABASE_ADMIN_URL;
    assert.ok(admin, "DATABASE_ADMIN_URL absente : la migration ne se rejoue pas sous son rôle");
    const proprio = new Pool({ connectionString: admin });
    const client = await proprio.connect();
    try {
      // Tout se joue dans une transaction annulée : le contrôle ne laisse
      // aucune trace dans la base que les autres suites partagent.
      await client.query("BEGIN");
      const { rows: ent } = await client.query("SELECT id FROM entreprises LIMIT 1");
      assert.ok(ent[0], "aucune entreprise en base : jouer `npm run db:seed` d'abord");
      await client.query("SELECT set_config('app.entreprise_id', $1, true)", [ent[0].id]);

      // **Ce que la base doit contenir, dit par la FONCTION.** Écrire les
      // résultats en dur ici rendrait le contrôle muet le jour où le patron
      // change de civilité : il rougirait sur le mot au lieu de vérifier que
      // les deux implémentations s'accordent, ce qui est son seul sujet.
      const attendu: Record<string, string> = {
        // Le cas du patron.
        "Zzz Martins": avecCivilite("Zzz Martins"),
        // « Chez » disparaît, la civilité déjà là ne double pas.
        "Mme Zzz Roux": avecCivilite("Mme Zzz Roux"),
        // Une société ne reçoit jamais de civilité.
        "SARL Zzz Untel": avecCivilite("SARL Zzz Untel"),
      };
      for (const nomClient of Object.keys(attendu)) {
        const { rows } = await client.query(
          "INSERT INTO clients (entreprise_id, nom) VALUES ($1, $2) RETURNING id",
          [ent[0].id, nomClient]
        );
        await client.query("INSERT INTO chantiers (entreprise_id, client_id, nom) VALUES ($1, $2, $3)", [
          ent[0].id,
          rows[0].id,
          `Chez ${nomClient}`,
        ]);
      }
      // Et un chantier NOMMÉ À LA MAIN, qui ne doit pas être touché : c'est la
      // saisie du patron, elle lui appartient.
      const { rows: cl } = await client.query(
        "INSERT INTO clients (entreprise_id, nom) VALUES ($1, $2) RETURNING id",
        [ent[0].id, "Zzz Lefevre"]
      );
      await client.query("INSERT INTO chantiers (entreprise_id, client_id, nom) VALUES ($1, $2, $3)", [
        ent[0].id,
        cl[0].id,
        "Abattage Zzz rue des Lilas",
      ]);

      // **LE CONTEXTE EST EFFACÉ AVANT DE JOUER LA MIGRATION, ET C'EST TOUT
      // L'INTÉRÊT DU CONTRÔLE.** Première version : il restait posé pour les
      // insertions ci-dessus, la migration en héritait (`set_config` local vaut
      // pour toute la transaction), et le contrôle passait au vert même après
      // qu'on eut retiré la pose du contexte à l'intérieur de la migration —
      // c'est-à-dire sur la version qui, en production, ne renomme rien.
      //
      // Un contrôle qui ne sait pas échouer ne prouve rien (`AGENTS.md`) :
      // celui-ci a été confronté à la migration défaillante, et il rougit.
      await client.query("SELECT set_config('app.entreprise_id', '', true)");

      await client.query(sql);

      // **La migration efface le contexte derrière elle**, à dessein : elle ne
      // doit rien laisser traîner. Il faut donc le reposer pour relire — sans
      // quoi la relecture rend zéro ligne et le contrôle accuse la migration
      // de n'avoir rien fait. C'est le même piège que celui qu'il surveille,
      // rencontré une seconde fois en l'écrivant.
      await client.query("SELECT set_config('app.entreprise_id', $1, true)", [ent[0].id]);

      const { rows: apres } = await client.query(
        `SELECT cl.nom AS client, c.nom AS chantier
         FROM chantiers c JOIN clients cl ON cl.id = c.client_id
         WHERE cl.nom LIKE '%Zzz %'`
      );
      assert.ok(apres.length >= 4, `seulement ${apres.length} chantier(s) d'épreuve retrouvés`);

      const ecarts: string[] = [];
      for (const ligne of apres) {
        const veut = attendu[ligne.client] ?? "Abattage Zzz rue des Lilas";
        if (ligne.chantier !== veut) {
          ecarts.push(`« ${ligne.client} » : « ${ligne.chantier} » au lieu de « ${veut} »`);
        }
      }
      assert.deepEqual(
        ecarts,
        [],
        "La migration n'a pas renommé ce qu'elle devait :\n      " +
          ecarts.join("\n      ") +
          "\n      (Si TOUS les noms sont restés « Chez … », c'est le contexte " +
          "d'entreprise qui manque — voir l'en-tête de la migration.)"
      );
    } finally {
      await client.query("ROLLBACK");
      client.release();
      await proprio.end();
    }
  });

  await pool.end();

  if (echecs > 0) {
    console.error(`\n${echecs} contrôle(s) en échec.`);
    process.exit(1);
  }
  console.log("\nTous les contrôles de la civilité sont passés.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
