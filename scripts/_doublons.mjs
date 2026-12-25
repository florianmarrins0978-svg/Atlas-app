/**
 * UNE FONCTION, UN NOM, UN FICHIER : la règle des doublons, écrite une seule fois.
 *
 * ───────────────────────────────────────────────────────────────────────────
 * **Sa demande du 16 décembre 2026 :** *« qu'il aille me chercher partout dans
 * l'application où il y a des doublons, des rustines, et qu'on corrige ça […]
 * Et ensuite, je veux que la règle pas de doublons et pas de rustines passe
 * en priorité. »*
 *
 * Ce qui l'a fait naître : une journée sur la partie fournisseurs, six causes,
 * dont quatre étaient une règle écrite deux fois (deux façons de lire un prix,
 * deux façons de montrer un document reçu…). La règle existait en prose
 * (`CLAUDE.md`, la première règle : « pas de doublon ») et le rappel de la racine
 * était sous les yeux : elle a été violée quand même. Ce qui tient, c'est un
 * contrôle mécanique.
 *
 * Deux garde-fous la lisent, et ils ne doivent pas répondre différemment :
 * `garde-doublons.mjs` AVERTIT à l'écriture, `test-pas-de-doublon.ts` REFUSE
 * dans la batterie. Deux lectures finiraient par diverger, et celle qui écrit
 * laisserait passer ce que celle qui livre refuse : d'où ce module.
 *
 * **CE QU'IL LIT : le nom des fonctions EXPORTÉES de `src/`**, déclarées
 * (`export function`) ou posées dans une constante (`export const f = () =>`).
 * Un même nom dans deux fichiers est soit une même règle écrite deux fois (la
 * rustine à fondre en une), soit deux règles différentes sous un même nom (un
 * piège pour la session qui importera la mauvaise). Les deux se corrigent.
 *
 * **ET LES COPIES LOCALES** : une fonction NON exportée qui porte le nom d'une
 * fonction exportée par un autre fichier. C'est la forme exacte du
 * `montantDeLaLigne` recopié dans `devis-complet/actions.ts` (en nombres à
 * virgule, un centime faux sur 12,50 × 17,33 €) : invisible pour un contrôle
 * qui ne lirait que les exports.
 *
 * **CE QU'IL NE VOIT PAS, et qui reste au jugement :** une même règle sous
 * deux noms, un calcul recopié en ligne. L'inventaire du 16 décembre les
 * cherche à la main (`docs/doublons-et-rustines.md`).
 *
 * **POURQUOI L'ARBRE PLUTÔT QU'UNE EXPRESSION RÉGULIÈRE**, comme `_tirets.mjs` :
 * une déclaration peut s'étaler sur trois lignes, porter un type qui contient
 * lui-même « => », vivre dans un gabarit de texte. TypeScript sait où sont
 * vraiment les déclarations ; une expression régulière le devinerait.
 * ───────────────────────────────────────────────────────────────────────────
 */
import ts from "typescript";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

/**
 * Les noms que Next.js IMPOSE : un fichier de route exporte `GET`, un
 * instrument `register`. Les retrouver dans cinquante fichiers est la
 * convention du cadre, pas une règle recopiée.
 *
 * `default`, `metadata`, `dynamic`, `revalidate`, `runtime`, `viewport` n'y
 * sont pas : un export par défaut n'a pas de nom ici, et les autres sont des
 * valeurs, que ce contrôle ne lit pas.
 */
export const NOMS_DU_CADRE = new Set([
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "HEAD",
  "OPTIONS",
  "generateMetadata",
  "generateStaticParams",
  "generateViewport",
  "generateImageMetadata",
  "generateSitemaps",
  "middleware",
  "proxy",
  "register",
  "onRequestError",
  "onRouterTransitionStart",
]);

/**
 * LA DETTE DU 16 DÉCEMBRE 2026 : chaque nom exporté par plusieurs fichiers de
 * `src/`, et le nombre de fichiers qui l'exportent.
 *
 * **Elle ne peut que baisser.** Un nom neuf qui s'y ajoute, ou un fichier de
 * plus pour un nom qui y est, fait rougir la batterie. Un doublon fondu en une
 * seule règle doit en SORTIR (ou voir son compte baisser) dans le même lot,
 * sinon la batterie rougit aussi : c'est ce compte qu'il regarde baisser, et
 * il doit dire vrai.
 *
 * Chaque entrée est décrite, avec sa correction proposée, dans
 * `docs/doublons-et-rustines.md`.
 */
export const DETTE = {
  Feuille: 2,
  adresseAuPoint: 2,
  adresseDuCompte: 2,
  ajouter: 2,
  ajouterPhoto: 2,
  ajouterPrestation: 2,
  ajouterPrestationAction: 2,
  ceQueLaFicheDit: 2,
  ceQuiManque: 2,
  creerEnvoi: 2,
  dansLaPeriode: 4,
  decoderTexte: 2,
  enCentimes: 2,
  enregistrerObjet: 3,
  estMotif: 2,
  familleDe: 2,
  grilleDuMois: 2,
  joursDuChantier: 2,
  lendemain: 3,
  libelleMinutes: 2,
  libellePeriode: 2,
  ligneDuChoix: 2,
  lignesDeLaPiece: 2,
  lireCsv: 2,
  lireLaSaisie: 2,
  lireObjet: 3,
  lirePassage: 2,
  listerDossiers: 2,
  listerPrestations: 2,
  memeAdresse: 2,
  messageDePanne: 2,
  moisDuJour: 4,
  moisVoisin: 2,
  nomDe: 2,
  // `nomDuMois: 2` est sorti le 19 décembre 2026 : le titre d'un mois s'écrit
  // par `moisEnTitre` et `moisEtAnnee` (`jour.ts`), les deux copies retirées.
  // `normaliser: 3` est sorti le 20 décembre 2026 : les mots d'une phrase se
  // comparent par `normaliserEnMots` (`recherche-client.ts`), trois copies
  // retirées, dont une seule était passée en NFKD.
  normaliserUnite: 2,
  phraseDeCeQuiManque: 2,
  phraseDuCompte: 3,
  phraseDuManque: 3,
  phraseDuRefus: 3,
  pieceDeLaFacture: 2,
  rapprocher: 3,
  resumeDuMois: 2,
  signerAttestationAction: 2,
  supprimerObjet: 3,
  tailleDuLogo: 2,
  tauxLisible: 2,
};

/**
 * LA DETTE DES COPIES LOCALES, au 16 décembre 2026 : chaque nom de fonction
 * NON exportée qui est exporté par un autre fichier de `src/`, et le nombre de
 * fichiers qui en gardent une copie locale. Même règle que `DETTE` : elle ne
 * fait que baisser, et elle dit vrai.
 */
export const DETTE_LOCALE = {
  Etat: 1,
  Filet: 4,
  Fleche: 1,
  Legende: 1,
  Pastille: 5,
  Rubrique: 5,
  adressesDe: 1,
  analyser: 1,
  boite: 1,
  boiteDuTexte: 1,
  borne: 6,
  categorieDe: 1,
  centimes: 4,
  charteDeLaPersonne: 1,
  chiffrer: 1,
  classer: 1,
  crc32: 1,
  dernierEnvoi: 1,
  distance: 1,
  dureeDuChantier: 1,
  echapper: 2,
  empreinteDe: 1,
  enCentimes: 1,
  enEuros: 1,
  enHexa: 1,
  euros: 6,
  jetonsDe: 1,
  // `jourEtMois: 1` est sorti le 20 décembre 2026 : l'accueil composait son
  // carré sous ce nom, à l'heure du serveur (`jourEnCarre`, `jour.ts`).
  jourEtMoisEnLettres: 1,
  jourIso: 2,
  lendemain: 1,
  // `libelleDuree: 1` est sorti le 19 décembre 2026 : l'écran d'envoi écrit la
  // durée repliée par `libelleDureeCourt`, la règle de la molette.
  // `enChiffres: 1` aussi : la copie des numéros (`nombres-dictes.ts`) s'appelle
  // `commeDansUnNumero`, et les mots-nombres n'ont plus qu'une lecture.
  // `lireMontant: 1` est sorti le 17 décembre 2026 (vague 2, la revue des
  // oublis) : la lecture locale de la grille de prix est remplacée par
  // `montantLu`, côté serveur comme côté écran.
  messageAttente: 1,
  // `moisDecale: 1` est sorti le 25 décembre 2026 (les jours d'école) : la copie
  // de la fiche d'apprenti a laissé place à `moisVoisin` et à
  // `fenetreDuCalendrierDEcole`, qui s'appuie sur celle de `src/lib/mois.ts`.
  natureDeLaCle: 1,
  nomDe: 3,
  // `nombre: 9` est sorti le 17 décembre 2026 (vague 2) : la doublure
  // exportée de `nombreSaisi` dans ChampsDuDevis.tsx est supprimée, et les
  // neuf `nombre` locaux ne portent plus le nom d'une fonction exportée. Ils
  // ne sont pas tous corrigés pour autant : trois sont la même lecture d'une
  // réponse de l'IA (`lire-ticket`, `lire-allure-devis`, `lire-croquis`),
  // inscrite à l'inventaire (`docs/doublons-et-rustines.md`).
  normaliser: 5,
  noterLecture: 1,
  prixLu: 1,
  quantiteLisible: 1,
  quantiteLue: 1,
  quiPaie: 1,
  repartir: 1,
  seulement: 1,
  somme: 3,
  tourner: 1,
  voile: 1,
};

const SOURCE = /\.(ts|tsx|js|jsx|mjs)$/;

/** Un fichier de `src/` qui porte du code, chemin relatif à la racine, en « / ». */
export function estUnSourceDeSrc(relatif) {
  const r = String(relatif ?? "").replace(/\\/g, "/");
  return r.startsWith("src/") && SOURCE.test(r) && !r.endsWith(".d.ts");
}

/**
 * Les fonctions qu'un texte déclare sous un nom, au premier niveau du fichier :
 * celles qu'il EXPORTE, et celles qu'il garde pour lui.
 *
 * Un `export default` n'a pas de nom à confondre ; une constante qui n'est
 * pas une fonction (`export const TAUX = 0.2`) n'est pas une règle.
 */
export function fonctionsDe(texte, chemin = "fichier.ts") {
  const tsx = /\.(tsx|jsx)$/.test(chemin);
  const arbre = ts.createSourceFile(
    chemin,
    String(texte ?? ""),
    ts.ScriptTarget.Latest,
    false,
    tsx ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  );
  const exportees = new Set();
  const locales = new Set();
  for (const decl of arbre.statements) {
    const modificateurs = ts.canHaveModifiers(decl) ? ts.getModifiers(decl) ?? [] : [];
    if (modificateurs.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword)) continue;
    const rangee = modificateurs.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) ? exportees : locales;
    if (ts.isFunctionDeclaration(decl) && decl.name) rangee.add(decl.name.text);
    if (ts.isVariableStatement(decl)) {
      for (const v of decl.declarationList.declarations) {
        const init = v.initializer;
        if (ts.isIdentifier(v.name) && init && (ts.isArrowFunction(init) || ts.isFunctionExpression(init))) {
          rangee.add(v.name.text);
        }
      }
    }
  }
  return { exportees: [...exportees], locales: [...locales] };
}

function sourcesDe(dossier, racine, acc) {
  for (const nom of readdirSync(dossier)) {
    const plein = path.join(dossier, nom);
    if (statSync(plein).isDirectory()) sourcesDe(plein, racine, acc);
    else {
      const relatif = path.relative(racine, plein).replace(/\\/g, "/");
      if (estUnSourceDeSrc(relatif)) acc.push(relatif);
    }
  }
  return acc;
}

/**
 * Sur tout `src/` : nom → fichiers qui l'exportent, et nom → fichiers qui en
 * gardent une fonction locale.
 *
 * `seulement` restreint la lecture à quelques noms : le garde d'écriture ne
 * parse alors que les fichiers dont le texte les contient, au lieu des mille
 * trois cents de `src/` à chaque geste.
 */
export function lireSrc(racine, seulement = null) {
  const exportees = new Map();
  const locales = new Map();
  const ranger = (carte, nom, relatif) => {
    if (seulement && !seulement.includes(nom)) return;
    if (!carte.has(nom)) carte.set(nom, []);
    carte.get(nom).push(relatif);
  };
  for (const relatif of sourcesDe(path.join(racine, "src"), racine, [])) {
    const texte = readFileSync(path.join(racine, relatif), "utf8");
    if (seulement && !seulement.some((n) => texte.includes(n))) continue;
    const lu = fonctionsDe(texte, relatif);
    for (const nom of lu.exportees) ranger(exportees, nom, relatif);
    for (const nom of lu.locales) ranger(locales, nom, relatif);
  }
  return { exportees, locales };
}

/** Les noms exportés par plus d'un fichier, hors noms imposés par Next.js. */
export function doublonsDe(parNom) {
  const doublons = new Map();
  for (const [nom, fichiers] of parNom) {
    if (fichiers.length > 1 && !NOMS_DU_CADRE.has(nom)) doublons.set(nom, [...fichiers].sort());
  }
  return doublons;
}

/**
 * Les copies locales : nom exporté par un fichier → les AUTRES fichiers qui en
 * gardent une fonction locale du même nom.
 */
export function copiesLocalesDe(exportees, locales) {
  const copies = new Map();
  for (const [nom, fichiers] of locales) {
    if (NOMS_DU_CADRE.has(nom) || !exportees.has(nom)) continue;
    const ailleurs = fichiers.filter((f) => !exportees.get(nom).includes(f));
    if (ailleurs.length > 0) copies.set(nom, [...ailleurs].sort());
  }
  return copies;
}

/**
 * La comparaison à la dette, pure : ce qui l'aggrave, et ce qui doit en sortir.
 *
 *  - `nouveaux` : un nom qui n'était exporté que par un fichier l'est par deux ;
 *  - `enTrop` : un nom de la dette gagne un fichier ;
 *  - `aBaisser` : un nom de la dette a perdu un fichier, ou n'est plus en double.
 *    La dette doit le dire dans le même lot, sinon le compte qu'il regarde ment.
 *
 * @param {Map<string, string[]>} doublons
 * @param {Record<string, number>} [dette]
 */
export function ecartsALaDette(doublons, dette = DETTE) {
  const nouveaux = [];
  const enTrop = [];
  const aBaisser = [];
  for (const [nom, fichiers] of doublons) {
    const connu = dette[nom];
    if (connu === undefined) nouveaux.push({ nom, fichiers });
    else if (fichiers.length > connu) enTrop.push({ nom, fichiers, connu });
    else if (fichiers.length < connu) aBaisser.push({ nom, avant: connu, maintenant: fichiers.length });
  }
  for (const [nom, connu] of Object.entries(dette)) {
    // Absent du constat : plus aucune copie à compter, il sort de la dette.
    if (!doublons.has(nom)) aBaisser.push({ nom, avant: connu, maintenant: 0 });
  }
  return { nouveaux, enTrop, aBaisser };
}

/** Ce que la session doit faire devant un doublon neuf : le même texte pour les deux gardes. */
export const CE_QU_ON_FAIT = [
  "Avant d'écrire une règle, chercher si elle existe déjà : le NOM et le",
  "CONCEPT (un grep du calcul, pas seulement du mot). Puis, selon le cas :",
  "  1. c'est la même règle : l'importer, ne pas la réécrire. Une seconde",
  "     version d'une règle est une rustine (CLAUDE.md, la première règle) ;",
  "  2. ce sont deux règles différentes : donner à la nouvelle un nom qui dit",
  "     ce qu'elle fait de différent.",
].join("\n");
