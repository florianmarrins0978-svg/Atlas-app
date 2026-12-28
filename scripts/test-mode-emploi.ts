import assert from "node:assert";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { FICHES_MODE_EMPLOI, chercherFiches, fichesDeLEcran, visiteDemandee, type FicheModeEmploi } from "../src/lib/mode-emploi";
import { rechercherModeEmploi } from "../src/server/ai/tools/rechercher-mode-emploi";
import { QUESTIONS_PAR_ZONE } from "./_questions-mode-emploi";

/**
 * Le mode d'emploi que récite l'assistant, confronté au CODE.
 *
 * **Pourquoi cette suite existe.** Une fiche dit un geste — « glissez, puis
 * Retirer ». Le jour où ce bouton change de nom, disparaît, ou change d'écran,
 * l'assistant continuerait de l'enseigner : l'artisan chercherait cinq minutes
 * avant de conclure que l'application est cassée. Une documentation périmée est
 * pire qu'absente, on s'y fie encore (`CLAUDE.md` §1).
 *
 * Chaque fiche porte donc son fichier source et des `preuves` — des morceaux de
 * texte qui doivent s'y trouver. C'est cette confrontation qui est éprouvée
 * ici, et rien d'autre.
 */

let passed = 0;
let failed = 0;
async function test(nom: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    console.log(`✅ ${nom}`);
    passed++;
  } catch (err) {
    console.error(`❌ ${nom}`);
    console.error(`   ${err instanceof Error ? err.message : err}`);
    failed++;
  }
}

const RACINE = path.join(__dirname, "..");

/**
 * Le fichier source SANS ses commentaires.
 *
 * **Payé le 24 septembre 2026.** La fiche « termines-facturer » enseignait
 * l'onglet « À facturer », parti le 13 septembre : sa preuve passait quand
 * même, parce que le commentaire qui racontait le départ de l'onglet citait
 * son nom. Un commentaire n'est pas peint à l'écran ; ce qui prouve un geste,
 * c'est le code.
 *
 * **Les commentaires sont lus par l'analyseur de TypeScript, pas par une
 * expression régulière** : celle-ci aurait coupé « https:// » en deux. Et ils
 * sont BLANCHIS sur place plutôt que le fichier réimprimé, parce que
 * l'imprimeur récrit « Préparer » en « Préparer » : toutes les preuves
 * accentuées seraient tombées à tort.
 */
function codeSansCommentaires(chemin: string, texte: string): string {
  const fichier = ts.createSourceFile(chemin, texte, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const plages: [number, number][] = [];
  const visiter = (noeud: ts.Node) => {
    // Un `{/* … */}` d'écran n'a pas d'expression : il n'est QUE commentaire.
    if (ts.isJsxExpression(noeud) && !noeud.expression) {
      plages.push([noeud.getStart(fichier), noeud.end]);
      return;
    }
    for (const r of ts.getLeadingCommentRanges(texte, noeud.pos) ?? []) plages.push([r.pos, r.end]);
    // Le texte d'un écran peut contenir « // » sans être un commentaire.
    if (noeud.kind === ts.SyntaxKind.JsxText) return;
    for (const enfant of noeud.getChildren(fichier)) visiter(enfant);
  };
  visiter(fichier);
  let propre = texte;
  for (const [debut, fin] of plages) {
    propre = propre.slice(0, debut) + " ".repeat(fin - debut) + propre.slice(fin);
  }
  return propre;
}

/**
 * Ce qu'une fiche doit prouver — extrait pour pouvoir être RETOURNÉ contre une
 * fausse fiche plus bas. Un contrôle qui n'a jamais échoué ne prouve rien
 * (`AGENTS.md`).
 */
function defautsDeLaFiche(fiche: FicheModeEmploi): string[] {
  const defauts: string[] = [];
  for (const { source: fichier, preuves } of [{ source: fiche.source, preuves: fiche.preuves }, ...(fiche.ailleurs ?? [])]) {
    const complet = path.join(RACINE, fichier);
    if (!existsSync(complet)) {
      defauts.push(`le fichier ${fichier} n'existe pas`);
      continue;
    }
    const code = codeSansCommentaires(complet, readFileSync(complet, "utf8"));
    for (const preuve of preuves) {
      if (!code.includes(preuve)) defauts.push(`« ${preuve} » ne se trouve plus dans ${fichier}`);
    }
  }
  for (const absent of fiche.absences ?? []) {
    const ou = codeDeSrc().find(([, code]) => code.includes(absent));
    if (ou) defauts.push(`« ${absent} » est arrivé dans ${ou[0]} : la fiche dit encore que ça n'existe pas`);
  }
  return defauts;
}

/** Tout `src/`, sans commentaires — lu une fois, pour les fiches qui disent « pas encore ». */
let cacheSrc: [string, string][] | null = null;
function codeDeSrc(): [string, string][] {
  if (cacheSrc) return cacheSrc;
  const fichiers = (readdirSync(path.join(RACINE, "src"), { recursive: true }) as string[]).filter((f) =>
    /\.(ts|tsx)$/.test(f)
  );
  cacheSrc = fichiers
    // Le mode d'emploi cite ce qui manque : il ne peut pas se prouver présent.
    .filter((f) => !f.endsWith(path.join("lib", "mode-emploi.ts")) && !f.startsWith(path.join("lib", "fiches-mode-emploi")))
    .map((f) => {
      const complet = path.join(RACINE, "src", f);
      return [path.join("src", f), codeSansCommentaires(complet, readFileSync(complet, "utf8"))];
    });
  return cacheSrc;
}

// --- Chaque écran a sa fiche ------------------------------------------------
//
// **Sa demande du 15 décembre 2026 :** *« je pense que l'assistant n'est pas
// au fait de toutes les nouvelles tâches qu'un utilisateur peut faire […] si
// un utilisateur a la moindre question, il doit pouvoir se retourner sur
// lui »*. Vingt écrans arrivés en un mois (le comptable, la banque, les
// véhicules, le crédit d'impôt) n'avaient aucune fiche : rien ne liait un écran
// neuf à ce que l'assistant récite, et chaque session l'oubliait de bonne foi.
//
// Un écran est COUVERT quand une fiche cite, en `source` ou dans `ailleurs`,
// un fichier de son dossier, sa page, ou un fichier que sa page importe
// directement. Le dernier cas compte les composants de `src/components/` que
// la page monte : c'est là que vivent bien des gestes.

/** Ce que ces écrans sont, et pourquoi l'assistant n'a rien à en dire. */
const ECRANS_SANS_FICHE: { prefixe: string; raison: string }[] = [
  { prefixe: "src/app/design", raison: "les maquettes du dépôt, qu'aucun artisan n'ouvre" },
  { prefixe: "src/app/reglages/idees-recues", raison: "la page de l'éditeur de Cause, introuvable pour tout autre compte" },
  { prefixe: "src/app/reglages/factures-cause", raison: "les factures Cause de l'éditeur, introuvables pour tout autre compte" },
  { prefixe: "src/app/chantiers/[id]/note-vocale", raison: "une ancienne adresse qui renvoie à la fiche du client, où l'on dicte" },
];

function resoudreImport(depuis: string, specification: string): string | null {
  let base: string;
  if (specification.startsWith("@/")) base = path.join("src", specification.slice(2));
  else if (specification.startsWith(".")) base = path.join(path.dirname(depuis), specification);
  else return null;
  for (const candidat of [base, `${base}.tsx`, `${base}.ts`, path.join(base, "index.tsx"), path.join(base, "index.ts")]) {
    if (/\.tsx?$/.test(candidat) && existsSync(path.join(RACINE, candidat))) return candidat;
  }
  return null;
}

/** Les dossiers d'écran qu'aucune fiche ne cite, hors des exceptions déclarées. */
function ecransSansFiche(fiches: FicheModeEmploi[]): string[] {
  const sources = new Set(fiches.flatMap((f) => [f.source, ...(f.ailleurs ?? []).map((a) => a.source)]));
  const dossiersCites = new Set([...sources].map((s) => path.dirname(s)));
  const pages = (readdirSync(path.join(RACINE, "src", "app"), { recursive: true }) as string[])
    .filter((f) => path.basename(f) === "page.tsx")
    .map((f) => path.join("src", "app", f));
  return pages
    .filter((page) => {
      const dossier = path.dirname(page);
      if (ECRANS_SANS_FICHE.some((e) => dossier === e.prefixe || dossier.startsWith(`${e.prefixe}${path.sep}`))) return false;
      if (dossiersCites.has(dossier)) return false;
      const code = readFileSync(path.join(RACINE, page), "utf8");
      const importes = [...code.matchAll(/from\s+"([^"]+)"/g)].map((m) => resoudreImport(page, m[1]));
      return !importes.some((i) => i !== null && sources.has(i));
    })
    .map((page) => path.dirname(page))
    .sort();
}

async function main() {
  await test("Chaque fiche prouve son geste contre son fichier source", () => {
    const defauts = FICHES_MODE_EMPLOI.flatMap((f) => defautsDeLaFiche(f).map((d) => `${f.id} : ${d}`));
    assert.deepEqual(
      defauts,
      [],
      `Le code a bougé sous le mode d'emploi. Corrigez la fiche AVANT que l'assistant n'enseigne un geste mort :\n${defauts.join("\n")}`
    );
  });

  await test("Le contrôle sait échouer : une fiche qui invente un bouton est refusée", () => {
    const inventee: FicheModeEmploi = {
      id: "inventee",
      ecran: "Chantiers",
      ou: "nulle part",
      intitule: "Un geste qui n'existe pas",
      motsCles: ["inventer"],
      geste: "Appuyez sur « Supprimer définitivement ».",
      source: "src/app/EcranChantiers.tsx",
      preuves: ["Supprimer définitivement"],
    };
    assert.equal(defautsDeLaFiche(inventee).length, 1, "Une preuve absente du code doit être signalée");
  });

  await test("Le contrôle sait échouer : un fichier source disparu est signalé", () => {
    const orpheline: FicheModeEmploi = {
      ...FICHES_MODE_EMPLOI[0],
      id: "orpheline",
      source: "src/app/EcranQuiNExistePas.tsx",
    };
    assert.equal(defautsDeLaFiche(orpheline).length, 1);
  });

  await test("Chaque écran de l'application a au moins une fiche (sa demande du 15 décembre 2026)", () => {
    const orphelins = ecransSansFiche(FICHES_MODE_EMPLOI);
    assert.deepEqual(
      orphelins,
      [],
      `L'assistant ne sait rien de ces écrans. Écrivez leur fiche dans src/lib/fiches-mode-emploi/, ou, si aucun artisan ` +
        `n'y va, déclarez-les dans ECRANS_SANS_FICHE avec leur raison :\n${orphelins.join("\n")}`
    );
  });

  await test("Le contrôle sait échouer : sans fiches, les écrans sont signalés, et les exceptions non", () => {
    const orphelins = ecransSansFiche([]);
    for (const ecran of ["reglages/banque", "termines/comptable", "planning"]) {
      assert.ok(orphelins.includes(path.join("src", "app", ...ecran.split("/"))), `${ecran} sans fiche doit être signalé`);
    }
    assert.ok(!orphelins.some((o) => o.startsWith(path.join("src", "app", "design"))), "une exception déclarée ne se signale pas");
  });

  await test("Chaque exception d'écran sans fiche désigne un écran qui existe, avec sa raison", () => {
    for (const e of ECRANS_SANS_FICHE) {
      assert.ok(existsSync(path.join(RACINE, e.prefixe)), `${e.prefixe} n'existe plus : retirez l'exception`);
      assert.ok(e.raison.trim().length > 15, `${e.prefixe} : une exception sans raison est une dette`);
    }
  });

  await test("Aucun identifiant en double", () => {
    const ids = FICHES_MODE_EMPLOI.map((f) => f.id);
    assert.equal(new Set(ids).size, ids.length, "Deux fiches portent le même identifiant");
  });

  await test("Chaque fiche porte un geste, un écran et au moins une preuve", () => {
    for (const f of FICHES_MODE_EMPLOI) {
      assert.ok(f.geste.trim().length > 10, `${f.id} : le geste est vide ou trop court`);
      assert.ok(f.ecran.trim().length > 0, `${f.id} : pas d'écran`);
      assert.ok(f.motsCles.length >= 3, `${f.id} : trop peu de mots-clés pour être retrouvée`);
      assert.ok(f.preuves.length >= 1, `${f.id} : aucune preuve — la fiche ne peut plus être confrontée au code`);
    }
  });

  // **Sa règle du 25 août 2026 : « arrête de mettre des flèches, c'est moche ».**
  // Elle vise l'ORNEMENT — la flèche au bout d'un libellé —, pas le chevron qui
  // porte une vraie fonction : « ‹ » et « › » désignent le feuilletage des
  // semaines, et les nommer est le seul moyen de dire où appuyer. Le contrôle
  // fait donc la même distinction que la règle, sinon il réclamerait le
  // contraire de ce qui est à l'écran (`CLAUDE.md` §5 bis).
  await test("Aucune flèche décorative au bout d'un geste (sa règle du 25 août 2026)", () => {
    for (const f of FICHES_MODE_EMPLOI) {
      const texte = `${f.geste} ${f.intitule} ${f.reserve ?? ""}`;
      assert.ok(!texte.includes("→"), `${f.id} : la flèche « → » est de l'ornement`);
      assert.ok(!/[›‹]\s*$/.test(f.geste.trim()), `${f.id} : chevron décoratif en fin de geste`);
    }
  });

  // --- Ce qu'il demandera vraiment ---------------------------------------
  //
  // La question de sa demande du 25 août 2026, mot pour mot, et la réponse
  // qu'il attend. Si un jour elle ne sort plus, c'est la recherche qu'il faut
  // corriger — pas la question.
  await test("Sa question du 25 août ressort le glissement, mot pour mot", () => {
    const fiches = chercherFiches(
      "comment je fais pour supprimer un client en attente de rédaction de son devis sur la page chantier"
    );
    assert.ok(fiches.length > 0, "Aucune fiche trouvée pour sa question");
    assert.equal(fiches[0].id, "chantiers-retirer");
    assert.match(fiches[0].geste, /Glissez la ligne de droite à gauche/);
    assert.match(fiches[0].geste, /Retirer/);
  });

  const ATTENDUS: [string, string][] = [
    ["comment changer mon mot de passe", "reglages-mot-de-passe"],
    ["comment envoyer le devis au client", "devis-envoyer"],
    ["comment on fait une facture", "facture-creer"],
    ["comment je déplace un chantier sur le planning", "planning-deplacer"],
    // Sa question du 7 octobre 2026, mot pour mot ou presque.
    ["ma cliente âgée n'arrive pas à choisir ses dates, je peux la poser moi-même", "planning-poser-a-sa-place"],
    ["où je vois ma tva", "tva"],
    ["comment ajouter une photo", "photos-ajouter"],
    ["comment faire une remise à mon client", "devis-remise"],
    ["comment corriger un devis déjà envoyé", "devis-corriger-envoye"],
    ["comment dicter mon chantier", "fiche-note-vocale"],
    ["comment relier mon agenda google", "reglages-agenda"],
    ["comment ajouter un tarif", "reglages-tarifs"],
    ["comment mettre face id", "reglages-face-id"],
    ["comment changer le siret de mon entreprise", "reglages-identite"],
    ["comment je change mon métier", "reglages-metier"],
    ["je veux mettre le mode sombre", "reglages-apparence"],
    ["comment donner la feuille de chantier à mes gars sans les prix", "planning-feuille"],
    ["comment télécharger mes données", "reglages-donnees"],
    // **Sa demande du 24 septembre 2026 :** *« s'il cherche une touche ou
    // l'endroit où on range les devis, facture, avoir, fiche de sécurité, fiche
    // d'intervention, n'importe quoi, il DOIT pouvoir lui répondre »*. Avant ce
    // lot, les avoirs ne rendaient RIEN, « où sont mes factures » rendait la
    // création d'une facture, et la fiche de sécurité rendait la fiche
    // d'entretien de Paysage.
    ["où sont mes factures", "ou-factures"],
    ["où je retrouve une facture envoyée", "ou-factures"],
    ["où sont mes devis", "ou-devis"],
    ["où je range les devis", "ou-devis"],
    ["où sont les avoirs", "avoir"],
    ["comment je fais un avoir", "avoir"],
    ["où est la fiche de sécurité", "fiche-securite-retrouver"],
    ["comment remplir la fiche de sécurité", "fiche-securite-remplir"],
    ["où est la fiche d'intervention", "planning-fiche-intervention"],
    ["où est le planning", "ecran-planning"],
    ["où sont les chantiers terminés", "ecran-termines"],
    ["où sont les réglages", "ecran-reglages"],
    ["où est l'arrosage", "ecran-paysage"],
    ["où est la liste de mes clients", "clients-liste"],
    ["où sont les retours d'intervention", "termines-retours"],
    ["comment faire une facture sans devis", "termines-creer-facture"],
    ["il m'a payé comment je le note", "facture-payee"],
    ["où sont les factures pas encore payées", "facture-payee"],
    ["où sont les fiches de chantier envoyées", "ou-fiches-envoyees"],
    ["je trouve pas le bouton pour envoyer le devis", "devis-envoyer"],
    ["comment ajouter un salarié", "reglages-donner-acces"],
    ["comment voir mes clients", "clients-liste"],
    ["comment on encaisse un paiement", "facture-payee"],
    // **Sa capture du 28 septembre 2026**, mot pour mot, fautes comprises :
    // l'assistant répondait « ce n'est pas une fonctionnalité d'Atlas,
    // renseignez-vous auprès du support ». Aucune fiche ne disait comment
    // l'application garde ce qu'on y met. Sa règle : *« je voulais que
    // l'assistant puisse répondre à toutes les questions sur l'application »*.
    ["Combien de temps tu conserve les données dans lappli ?", "donnees-conservation"],
    ["Comment sont conserver les données ?", "donnees-conservation"],
    // Sa phrase du 26 décembre 2026 : « la manière d'ajouter un hivernage à un
    // client est un peu compliquée ». La fiche qui le dit, et non la liste de
    // ceux à hiverner.
    ["comment ajouter un hivernage à un client", "clients-hivernage"],
  ];

  await test("Les questions telles qu'il les pose retrouvent la bonne fiche", () => {
    const ecarts = ATTENDUS.filter(([question, attendu]) => chercherFiches(question)[0]?.id !== attendu).map(
      ([question, attendu]) => `« ${question} » → ${chercherFiches(question)[0]?.id ?? "(rien)"} au lieu de ${attendu}`
    );
    assert.deepEqual(ecarts, [], ecarts.join("\n"));
  });

  // **Sa demande du 24 septembre 2026, au soir : *« nourris-le avec toutes les
  // fonctions de l'appli, qu'il soit capable de les expliquer »*.** Une zone
  // par écran, et chaque fiche retrouvée par au moins une question.
  for (const [zone, questions] of Object.entries(QUESTIONS_PAR_ZONE)) {
    await test(`Zone ${zone} : chaque question retrouve sa fiche parmi les trois premières`, () => {
      // **Parmi les trois premières, pas forcément la première** : l'outil en
      // rend cinq et le modèle choisit celle qui répond. « Facturer mon
      // chantier » a deux portes, Terminés et le Planning, et les deux
      // fiches sont justes. Ses questions à lui (`ATTENDUS`) restent exigées
      // en tête.
      const ecarts = questions
        .filter(([q, attendu]) => !chercherFiches(q, 5).slice(0, 3).some((f) => f.id === attendu))
        .map(([q, attendu]) => `« ${q} » → ${chercherFiches(q, 5).slice(0, 3).map((f) => f.id).join(", ") || "(rien)"} sans ${attendu}`);
      assert.deepEqual(ecarts, [], ecarts.join("\n"));
    });
  }

  await test("Chaque fiche est retrouvée par au moins une question", () => {
    const visees = new Set([...ATTENDUS, ...Object.values(QUESTIONS_PAR_ZONE).flat()].map(([, id]) => id));
    const orphelines = FICHES_MODE_EMPLOI.filter((f) => !visees.has(f.id)).map((f) => f.id);
    assert.deepEqual(orphelines, [], `Aucune question ne vise : ${orphelines.join(", ")}`);
  });

  await test("Une question qui n'en est pas une ne rend RIEN", () => {
    // Le refus est la moitié de l'intérêt : sans lui, l'assistant répondrait
    // toujours quelque chose, et l'on cesserait de le croire.
    for (const hors of ["quel temps fait-il à Nantes", "combien coûte un abattage de chêne", "bonjour"]) {
      assert.deepEqual(chercherFiches(hors), [], `« ${hors} » ne devrait rien trouver`);
    }
  });

  // **Sa colère du 29 septembre 2026 :** *« pourquoi il est incapable
  // d'expliquer comment fonctionne le planning ? »* L'outil ne savait rendre
  // que des fiches isolées, et la consigne n'en laisse réciter qu'UNE : à
  // « comment fonctionne le planning », il répondait « Touchez Planning ».
  await test("« Comment fonctionne le planning » demande la VISITE de l'écran entier", () => {
    for (const q of ["comment fonctionne le planning", "explique-moi le planning", "à quoi sert le planning ?", "comment ça marche le planning", "tu peux m'expliquer le planning"]) {
      assert.equal(visiteDemandee(q), "Planning", `« ${q} » devrait ouvrir la visite du planning`);
    }
    assert.equal(visiteDemandee("comment fonctionne la tva"), "Ma TVA");
    for (const q of ["comment je déplace un chantier sur le planning", "où est le planning", "comment mettre un salarié absent"]) {
      assert.equal(visiteDemandee(q), null, `« ${q} » demande un geste, pas une visite`);
    }
    const ids = fichesDeLEcran("Planning").map((f) => f.id);
    for (const id of ["planning-ajouter-un-client", "planning-poser-depuis-le-bas", "planning-ajouter-autre-chose", "planning-absence", "planning-absence-retirer", "planning-equipe-cocher", "planning-couleurs"]) {
      assert.ok(ids.includes(id), `la visite du planning oublie ${id}`);
    }
  });

  await test("Une question vide ne rend rien plutôt que la première fiche venue", () => {
    assert.deepEqual(chercherFiches(""), []);
    assert.deepEqual(chercherFiches("   "), []);
  });

  await test("Le contrôle sait échouer : une preuve qui ne vit que dans un commentaire est refusée", () => {
    // « À facturer » n'existe plus à l'écran de Terminés que dans le
    // commentaire qui raconte son départ.
    const fantome: FicheModeEmploi = {
      ...FICHES_MODE_EMPLOI[0],
      id: "fantome",
      source: "src/app/termines/ListeTermines.tsx",
      preuves: ["l'onglet est parti le 13 septembre 2026"],
    };
    assert.equal(defautsDeLaFiche(fantome).length, 1, "Un commentaire ne prouve pas un bouton");
  });

  // --- Le sommaire : ce que le vrai modèle lit quand les mots ne suffisent pas
  //
  // La recherche par mots rate les tournures qu'aucun mot-clé n'a prévues
  // (« la touche », « c'est rangé où »). Le modèle, lui, les comprend : il
  // reçoit la liste des fiches par leur intitulé et redemande celle qui
  // répond, par son identifiant. Le geste récité vient toujours de la fiche.
  const contexte = {} as Parameters<typeof rechercherModeEmploi.executer>[0];

  await test("Rien trouvé : l'outil rend le sommaire, pas seulement un refus", async () => {
    const r = (await rechercherModeEmploi.executer(contexte, { question: "zzz qqq www" })) as {
      trouve: boolean;
      sommaire?: { id: string; ecran: string; intitule: string }[];
    };
    assert.equal(r.trouve, false);
    assert.equal(r.sommaire?.length, FICHES_MODE_EMPLOI.length, "Le sommaire doit porter toutes les fiches");
    assert.ok(r.sommaire?.every((s) => s.id && s.intitule && s.ecran));
  });

  await test("Une fiche se redemande par son identifiant, et sort telle qu'elle est écrite", async () => {
    const r = (await rechercherModeEmploi.executer(contexte, { fiche: "chantiers-retirer" })) as {
      trouve: boolean;
      fiches?: { geste: string }[];
    };
    assert.equal(r.trouve, true);
    assert.equal(r.fiches?.[0].geste, FICHES_MODE_EMPLOI.find((f) => f.id === "chantiers-retirer")!.geste);
  });

  await test("Le sommaire se demande aussi quand des fiches sont sorties, mais pas la bonne", async () => {
    const r = (await rechercherModeEmploi.executer(contexte, { sommaire: true })) as {
      sommaire?: { id: string }[];
    };
    assert.equal(r.sommaire?.length, FICHES_MODE_EMPLOI.length);
  });

  await test("Un identifiant inventé ne rend pas une fiche au hasard", async () => {
    const r = (await rechercherModeEmploi.executer(contexte, { fiche: "bouton-magique" })) as { trouve: boolean };
    assert.equal(r.trouve, false);
  });

  await test("Une fiche de lieu dit par quel onglet du bas on y entre", () => {
    // Il lit sur un téléphone, souvent depuis un autre écran : « l'écran
    // Terminés » ne dit pas où il est, « Terminés, dans la barre du bas » si.
    const onglets = ["Chantiers", "Planning", "Terminés", "Outils", "Réglages"];
    const floues = FICHES_MODE_EMPLOI.filter((f) => f.lieu && !onglets.some((o) => f.ou.includes(`« ${o} »`))).map(
      (f) => `${f.id} : « ${f.ou} »`
    );
    assert.deepEqual(floues, [], floues.join("\n"));
  });

  await test("Le contrôle sait échouer : une fiche « pas encore » rougit quand l'écran arrive", () => {
    const perimee: FicheModeEmploi = {
      ...FICHES_MODE_EMPLOI[0],
      id: "perimee",
      // Un libellé qui existe bel et bien dans `src/`.
      absences: ["Vos clients"],
    };
    assert.equal(defautsDeLaFiche(perimee).length, 1);
  });

  await test("Le contrôle sait échouer : une preuve fausse sur le chemin est signalée", () => {
    const cassee: FicheModeEmploi = {
      ...FICHES_MODE_EMPLOI[0],
      id: "cassee",
      ailleurs: [{ source: "src/app/EcranChantiers.tsx", preuves: ["Un bouton qui n'existe pas"] }],
    };
    assert.equal(defautsDeLaFiche(cassee).length, 1);
  });

  console.log(`\n${passed} test(s) réussi(s), ${failed} échec(s)`);
  if (failed > 0) process.exit(1);
}

void main();
