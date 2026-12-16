import { habillerLeLibelle } from "../../lib/forme-dictee";
import type { Ctx } from "../repositories/context";
import { genererBrouillon, confirmerBrouillon } from "../ai/services/brouillon-service";
import { lancerTranscription } from "../ai/services/transcription-service";
import { getBrouillon } from "../repositories/brouillons-informations";
import { marquerInformationsVerifiees, marquerPrixValide } from "../repositories/chantiers";
import {
  listerLignesPrix,
  ajouterLignePrix,
  lierPrestationsALaLigne,
  prestationsDuLibelle,
} from "../repositories/lignes-prix";
import { noterPropositionDictee } from "../repositories/termes-metier";
import { getNoteVocale, marquerDevisPrepare } from "../repositories/notes-vocales";
import { getOuCreerDevisBrouillon } from "../repositories/devis";
import { preparerPropositionPrix, questionMainOeuvre, type OriginePrix } from "../chiffrage/proposition-prix";
import { appliquerPropositionPrix } from "../chiffrage/appliquer-proposition";
import { peutPreparerLaPiece } from "../../lib/preparation-devis";
import { listerPrecisions, enregistrerPrecisions, type Precision } from "../repositories/precisions-chantier";
import { listerPrestations, listerPrestationsDuDevis, completerPrestation } from "../repositories/prestations";
import { prixSansQuantite, structureDepuisPrecisions } from "../../lib/prestation-structuree";
import { debutsDUnLibelleEnrichi, questionsAvantChiffrage, type QuestionChiffrage } from "../../lib/questions-chiffrage";
import { lireGrilles } from "../repositories/grilles-reglables";
import { lignesVendables } from "../../lib/lignes-vendables";
import { quantiteCommerciale } from "../../lib/quantite-commerciale";
import { libelleAvecDetail } from "../../lib/detail-de-la-ligne";
import type { LectureDictee, PropositionExtraction } from "../ai/schemas/extraction";
import { logger } from "../logger";

// **De la dictée au devis, en un seul geste.**
//
// Le patron, le 4 août 2026 : « toujours pas de devis créé tout seul à partir
// de la note vocale ! Problème qui traîne. » Il a raison, et le produit lui
// donnait raison depuis le début : `docs/AGENT.md` §2 décrit l'agent qui
// « transcrit, structure, cherche les tarifs, RÉDIGE LE DEVIS », avec **un seul
// arrêt** — le patron vérifie et valide le devis.
//
// Ce qui existait : chaque maillon, séparément, et éprouvé. Ce qui manquait :
// la chaîne. Le patron devait enchaîner à la main « Générer le brouillon »,
// « Confirmer », « Valider et calculer le prix », « Ajouter au détail »,
// « Préparer le devis » — cinq gestes sur quatre écrans, dont aucun ne menait
// au suivant. Un devis à 0,00 € l'attendait au bout s'il en oubliait un.
//
// Ce que cette fonction ne fait PAS, et ne fera jamais :
//
// - **Elle n'envoie rien.** L'arrêt avant l'envoi est intact : le devis est
//   préparé, le patron le relit, et c'est lui qui décide qu'il parte.
// - **Elle n'invente aucun prix.** Sans tarif correspondant et sans durée ni
//   équipe pour calculer, aucune ligne n'est écrite : le rapport dit pourquoi,
//   en français, et ce qu'il faut faire. Un devis à un montant inventé serait
//   pire que pas de devis du tout.
// - **Elle n'écrase aucune correction humaine.** Un brouillon retouché arrête
//   la chaîne et rend la main au patron, exactement comme le bouton « Générer ».

export type PrixDuDevis = {
  origine: OriginePrix;
  libelle: string;
  montant: string;
};

export type RapportDevisDepuisDictee = {
  /** Comprise par un modèle, ou recopiée mot à mot faute de fournisseur. */
  lecture: LectureDictee;
  prestations: string[];
  materiel: string[];
  dureePrevue: string | null;
  tailleEquipe: string | null;
  /** La ligne de prix écrite au détail, s'il a été possible d'en proposer une. */
  prix: PrixDuDevis | null;
  /** Pourquoi aucun prix n'a pu être proposé — en français, avec la suite à donner. */
  prixImpossible: string | null;
  /** Ambiguïtés et informations absentes de la dictée, à relire avant d'envoyer. */
  aVerifier: string[];
  totalHt: string;
  devisId: string;
};

export type ResultatDevisDepuisDictee =
  | { statut: "transcription_absente" }
  | { statut: "transcription_simulee" }
  | { statut: "conflit"; propositionNouvelle: PropositionExtraction }
  | { statut: "echec"; erreur: string }
  /**
   * L'arrêt d'avant-chiffrage : il manque ce qui **fait le prix**.
   *
   * Règle confirmée par le patron le 6 août 2026 : ce qui change le prix se
   * demande avant de chiffrer, le reste se signale sur le devis
   * (`docs/EXEMPLE-DICTEE.md` §7). Sur sa dictée du chêne mort, ces deux
   * questions valent 800 € d'écart.
   */
  | { statut: "questions"; questions: QuestionChiffrage[] }
  | { statut: "prepare"; rapport: RapportDevisDepuisDictee };

/**
 * **On mesure ce que la chaîne coûte, parce que personne ne le savait.**
 *
 * Le patron, le 12 août 2026 : *« entre le moment où je clique mon devis et le
 * moment où le devis apparaît, il s'est passé plus de six minutes. »* Le
 * raisonnement disait que c'était impossible — chaque appel à un modèle est
 * borné à trente secondes — mais **personne ne l'avait mesuré chez lui**, et
 * raisonner à distance sur une machine qu'on ne voit pas a déjà coûté cher à ce
 * dépôt (`AGENTS.md`).
 *
 * Cette enveloppe coûte deux `Date.now()` et clôt la question la prochaine
 * fois : si la chaîne met vraiment des minutes, le journal le dira, avec le
 * statut obtenu — et l'on saura quel maillon accuser au lieu de le deviner.
 *
 * Elle journalise **aussi quand la chaîne échoue** : une panne lente est
 * exactement le cas où la durée renseigne le plus.
 */
export async function preparerDevisDepuisDictee(
  ctx: Ctx,
  chantierId: string,
  options: { remplacer?: boolean } = {}
): Promise<ResultatDevisDepuisDictee> {
  const debut = Date.now();
  try {
    const resultat = await executerChaineDevis(ctx, chantierId, options);
    logger.info("Devis depuis dictée : chaîne terminée", {
      chantierId,
      statut: resultat.statut,
      dureeMs: Date.now() - debut,
    });
    return resultat;
  } catch (err) {
    logger.error("Devis depuis dictée : la chaîne a échoué", {
      chantierId,
      dureeMs: Date.now() - debut,
      motif: err instanceof Error ? err.message : String(err),
    });
    throw err;
  }
}

async function executerChaineDevis(
  ctx: Ctx,
  chantierId: string,
  options: { remplacer?: boolean } = {}
): Promise<ResultatDevisDepuisDictee> {
  // --- 1. La dictée devient une proposition structurée ---------------------
  let generation = await genererBrouillon(ctx, chantierId, { remplacer: options.remplacer });

  // **La chaîne transcrit elle-même, plutôt que de renvoyer le patron le faire.**
  //
  // Le patron, le 11 août 2026, en décrivant le geste qu'il voulait : *« ça
  // enverrait automatiquement toute la transcription sur la page du devis »*,
  // et *« en une touche, on fait tout ça »*.
  //
  // C'était le seul maillon manquant. Tout le reste de cette chaîne existait
  // et était éprouvé, mais elle exigeait une transcription DÉJÀ faite — si bien
  // qu'elle ne pouvait vivre que sur l'écran Transcription, à quatre écrans de
  // l'endroit où il venait de parler. Le geste unique qu'il réclamait butait
  // sur une étape qu'il fallait aller déclencher ailleurs.
  //
  // **On ne réessaie qu'UNE fois**, et seulement s'il y a un son à transcrire :
  // sans note, ou après la purge de l'audio (`docs/RGPD.md` §4), il n'y a rien
  // à reprendre et le dire vaut mieux que boucler.
  if (generation.statut === "transcription_absente") {
    const note = await getNoteVocale(ctx, chantierId);
    if (!note?.storageKey) return { statut: "transcription_absente" };
    const transcrite = await lancerTranscription(ctx, chantierId);
    // **UNE TRANSCRIPTION QUI ÉCHOUE N'EST PAS UNE DICTÉE ABSENTE — 3 novembre
    // 2026.** Elle retombait dans « transcription_absente », et la fiche client
    // disait *« Aucune dictée transcrite sur ce chantier : il n'y a rien à
    // reprendre »* à celui qui venait de dicter. C'était faux deux fois : la
    // dictée est là, son son aussi, et la reprendre est exactement ce que fait
    // « Réessayer » (sa planche du 3 novembre). L'échec se rend donc comme un
    // échec, avec la raison que le fournisseur a donnée.
    if (transcrite?.transcriptionStatut === "echouee") {
      const raison = transcrite.transcriptionErreur?.trim();
      return {
        statut: "echec",
        erreur: raison ? `La transcription n'a pas abouti. ${raison}` : "La transcription n'a pas abouti.",
      };
    }
    generation = await genererBrouillon(ctx, chantierId, { remplacer: options.remplacer });
  }
  if (generation.statut === "transcription_absente") return { statut: "transcription_absente" };
  if (generation.statut === "transcription_simulee") return { statut: "transcription_simulee" };
  if (generation.statut === "conflit") {
    return { statut: "conflit", propositionNouvelle: generation.propositionNouvelle };
  }
  if (generation.statut === "echec") return { statut: "echec", erreur: generation.erreur };

  // --- 2. La proposition devient les données du chantier -------------------
  // Un brouillon déjà confirmé n'est pas réappliqué : la génération ci-dessus
  // vient de le remettre à l'état « brouillon », mais un rejeu concurrent
  // pourrait l'avoir devancé. On relit alors ce qui existe, plutôt que de
  // doubler les prestations du patron.
  const confirmation = await confirmerBrouillon(ctx, chantierId);
  const brouillon = await getBrouillon(ctx, chantierId);
  const contenu = brouillon?.contenu;

  const prestations = confirmation.succes
    ? confirmation.prestationsCreees.map((p) => p.libelle)
    : (contenu?.prestations.map((l) => l.libelle) ?? []);
  const materiel = confirmation.succes
    ? confirmation.materielCree.map((m) => m.libelle)
    : (contenu?.materiel.map((l) => l.libelle) ?? []);

  await marquerInformationsVerifiees(ctx, chantierId);

  // --- 2 bis. L'arrêt d'avant-chiffrage ------------------------------------
  //
  // Ici, et pas ailleurs : les prestations sont écrites — donc rien de ce qui
  // précède n'est perdu s'il s'arrête là — et rien n'est encore chiffré.
  //
  // Ce qu'on demande vaut de l'argent, et rien d'autre. Sa dictée du chêne
  // mort ne dit ni la technique ni le diamètre, les deux seules choses qui
  // font passer l'abattage de 600 à 1 400 € : chiffrer sans demander serait se
  // tromper du simple au double, et une mention en bas de devis ne rattrape
  // pas 800 €.
  const questions = await questionsRestantes(ctx, chantierId, contenu?.prestations ?? []);
  if (questions.length > 0) return { statut: "questions", questions };

  return chiffrerEtPreparer(ctx, chantierId, { contenu, lecture: brouillon?.lecture ?? "modele", prestations, materiel });
}

/**
 * Les questions encore sans réponse sur ce chantier.
 *
 * Les réponses déjà données sont relues depuis la base : c'est ce qui empêche
 * l'arrêt de se rouvrir tout seul après avoir été franchi, y compris si la
 * dictée est relue plus tard.
 *
 * **Exportée depuis le 3 septembre 2026, et pour une seule raison.** La route
 * qui dit où en est la préparation (`api/chantiers/[chantierId]/devis-pret`)
 * doit pouvoir rapporter l'arrêt d'avant-chiffrage quand la réponse de l'action
 * s'est perdue. La recopier là-bas aurait donné deux listes de questions à
 * tenir d'accord — celle que la chaîne pose et celle que l'attente annonce —
 * et l'écart se serait vu sur un devis (`CLAUDE.md` §3).
 *
 * `prestations` reste le repli du brouillon, pour l'instant qui précède la
 * confirmation ; un appelant qui n'en a pas passe une liste vide, et ce sont
 * alors les prestations en base qui décident — ou rien, si la chaîne n'est pas
 * encore allée jusque-là.
 */
export async function questionsRestantes(
  ctx: Ctx,
  chantierId: string,
  prestations: { libelle: string; description?: string | null; quantite?: string | null; unite?: string | null }[]
): Promise<QuestionChiffrage[]> {
  const deja = await listerPrecisions(ctx, chantierId);
  // Ses façons d'abattre à lui : une question qui proposerait les trois
  // d'origine laisserait sa quatrième rangée vide pour toujours.
  const { axes } = await lireGrilles(ctx);

  // **On interroge les PRESTATIONS EN BASE quand elles existent, pas le
  // brouillon.** Sa règle du 31 août 2026 : *« une question n'est posée que si
  // l'information est réellement absente des données structurées de LA
  // prestation concernée. »*
  //
  // Le brouillon ne porte que ce que le modèle a rendu : ni `methode`, ni
  // `caracteristiques`. Décider sur lui, c'est décider sans regarder les
  // colonnes — et redemander une technique et un diamètre déjà connus. Le
  // brouillon reste le repli, pour l'instant qui précède la confirmation.
  const enBase = await listerPrestations(ctx, chantierId);
  const surQuoi = enBase.length > 0 ? enBase : prestations;

  // **Des jours et des hommes dictés : la carte de la main d'œuvre s'ajoute**
  // (sa règle du 21 octobre 2026). Elle ne remplace pas les questions de
  // grille : la technique et le diamètre posent la part de départ des
  // curseurs et s'écrivent sur le devis, et sa décision du 6 août tient
  // (« il demande si ça change le prix »).
  const mo = await questionMainOeuvre(ctx, chantierId);
  return [
    ...questionsAvantChiffrage(surQuoi, new Set(deja.map((p) => p.sujet)), axes.techniques),
    ...(mo.question ? [mo.question] : []),
  ];
}

/**
 * Reprend la chaîne après que le patron a répondu, **sans relire la dictée**.
 *
 * Repasser par la génération du brouillon rappellerait le modèle — il paierait
 * une seconde lecture pour rien — et pourrait produire une lecture légèrement
 * différente, donc renuméroter les questions et lui reposer celles auxquelles
 * il vient de répondre. Les prestations sont déjà en base : on repart de là.
 */
export async function enregistrerPrecisionsEtReprendre(
  ctx: Ctx,
  chantierId: string,
  reponses: Precision[]
): Promise<ResultatDevisDepuisDictee> {
  await enregistrerPrecisions(ctx, chantierId, reponses);
  await ecrirePrecisionsSurLesPrestations(ctx, chantierId);

  // **On poursuit même s'il reste des questions sans réponse.** L'arrêt est une
  // offre, jamais une barrière : appuyer sur « Continuer » EST sa décision, et
  // il connaît son métier mieux que ces règles.
  //
  // La première version reposait la question au lieu de chiffrer. L'écran
  // l'emmenait alors au devis quand même — un devis SANS AUCUNE LIGNE, parce
  // que le chiffrage n'avait jamais tourné. Passer outre l'arrêt lui coûtait
  // son devis : le pire des deux mondes, et invisible depuis le code seul.
  return poursuivreJusquAuDevis(ctx, chantierId);
}

/**
 * Range ses réponses dans les CASES des prestations déjà enregistrées : la
 * technique dans `methode`, les mesures dans `caracteristiques`.
 *
 * **Plus rien ne s'écrit dans le libellé** (`ARCHITECTURE.md` §598, son « ok »
 * du 20 novembre 2026). Jusque-là, ses réponses y étaient aussi collées entre
 * parenthèses, puis reconnues, puis effacées de la désignation : trois règles
 * pour un texte que personne ne lisait plus, et la parenthèse du 18 novembre
 * sur sa désignation. Le prix lit les cases et ses réponses enregistrées
 * (`mesuresResolues`), le devis les redit sous le travail (§597).
 *
 * Le rapprochement se fait sur le **libellé au moment de la question**, pas sur
 * le rang : une relecture de la dictée peut réordonner les lignes, et un report
 * fondé sur la position collerait alors la technique d'un arbre sur un autre.
 * Un libellé d'avant, qui porte encore ses réponses, se reconnaît par son
 * début (`debutsDUnLibelleEnrichi`), sous ses deux formes.
 */
async function ecrirePrecisionsSurLesPrestations(ctx: Ctx, chantierId: string): Promise<void> {
  const precisions = await listerPrecisions(ctx, chantierId);
  if (precisions.length === 0) return;

  const parPrestation = new Map<string, true>();
  for (const p of precisions) parPrestation.set(p.libellePrestation.trim().toLowerCase(), true);

  for (const prestation of await listerPrestations(ctx, chantierId)) {
    const actuel = prestation.libelle.trim().toLowerCase();
    const cle = [...parPrestation.keys()].find(
      (c) => actuel === c || debutsDUnLibelleEnrichi(c).some((debut) => actuel.startsWith(debut))
    );
    if (cle === undefined) continue;

    // La seule source sûre de la méthode et des mesures : le contrat
    // d'extraction ne les demande pas au modèle, mais le patron les a saisies
    // lui-même à l'arrêt qui vaut de l'argent. On déplace une donnée certaine,
    // on n'en fabrique aucune.
    const siennes = precisions.filter((p) => p.libellePrestation.trim().toLowerCase() === cle);
    await completerPrestation(ctx, prestation.id, structureDepuisPrecisions(siennes));
  }
}

async function poursuivreJusquAuDevis(
  ctx: Ctx,
  chantierId: string
): Promise<ResultatDevisDepuisDictee> {
  const brouillon = await getBrouillon(ctx, chantierId);
  const contenu = brouillon?.contenu;

  // Ce qu'il a laissé sans réponse ressort sur le devis plutôt que de
  // disparaître : c'est la seconde moitié de sa règle — ce qui n'a pas été
  // demandé, ou pas obtenu, se **signale**.
  const sansReponse = await questionsRestantes(ctx, chantierId, contenu?.prestations ?? []);

  return chiffrerEtPreparer(ctx, chantierId, {
    aSignaler: sansReponse.map((q) => `${q.libellePrestation} : ${q.question.toLowerCase()}, sans réponse`),
    contenu,
    lecture: brouillon?.lecture ?? "modele",
    prestations: contenu?.prestations.map((l) => l.libelle) ?? [],
    materiel: contenu?.materiel.map((l) => l.libelle) ?? [],
  });
}

async function chiffrerEtPreparer(
  ctx: Ctx,
  chantierId: string,
  vues: {
    contenu: PropositionExtraction | undefined;
    lecture: LectureDictee;
    prestations: string[];
    materiel: string[];
    /** Questions de prix laissées sans réponse — portées au devis, pas oubliées. */
    aSignaler?: string[];
  }
): Promise<ResultatDevisDepuisDictee> {
  const { contenu, prestations, materiel } = vues;

  // --- 3. Le prix ----------------------------------------------------------
  // La proposition est calculée à partir des données qui viennent d'être
  // écrites : tarif correspondant s'il en existe un, sinon chiffrage à partir
  // de la durée et de l'équipe dictées.
  const proposition = await preparerPropositionPrix(ctx, chantierId);
  let prix: PrixDuDevis | null = null;
  let prixImpossible: string | null = null;

  if (!proposition) {
    prixImpossible = "Chantier introuvable.";
  } else if (proposition.origine === "tarifs_ambigus") {
    // Choisir à sa place serait choisir son prix. On s'arrête, on le dit.
    const noms = proposition.tarifsCandidats.map((t) => `« ${t.intitule} » (${t.prix} €)`).join(", ");
    prixImpossible = `Plusieurs de vos tarifs correspondent : ${noms}.`;
  } else if (proposition.prixPropose === null || !proposition.libelle) {
    // **La phrase dit ce qui est vrai** : depuis le 6 décembre 2026, des jours
    // et des hommes dictés arrivent ici aussi, sur une ligne de main d'œuvre à
    // chiffrer. « La dictée ne dit ni la durée ni l'équipe » serait alors faux.
    prixImpossible = proposition.lignes.some((l) => l.mainDoeuvre)
      ? "Aucun de vos prix ne correspond, ni celui du jour par homme."
      : "Aucun tarif ne correspond, et la dictée ne dit ni la durée ni l'équipe.";
  } else {
    const application = await appliquerPropositionPrix(ctx, chantierId);
    if (application.succes) {
      // **Le rapport annonce le TOTAL, et nomme toutes les lignes.** Depuis que
      // la fente se détache du reste, n'en montrer qu'une ferait croire au
      // patron que l'autre n'a pas été écrite — et le total affiché ne
      // correspondrait pas à son devis.
      const total = application.lignes.reduce((s, l) => s + Number(l.montant), 0);
      prix = {
        origine: proposition.origine,
        libelle: application.lignes.map((l) => l.libelle).join("\n"),
        montant: total.toFixed(2),
      };
    } else if (application.dejaAuDetail) {
      // **Le cas courant : il rejoue l'enchaînement, et le devis est déjà là.**
      // Ce n'est pas un échec du prix : le dire « impossible » arrêtait l'écran
      // au lieu de l'emmener sur son devis (22 octobre 2026). Le rapport
      // annonce ce qui y est.
      const deja = await listerLignesPrix(ctx, chantierId);
      prix = {
        origine: proposition.origine,
        libelle: deja.map((l) => l.libelle).join("\n"),
        montant: deja.reduce((s, l) => s + Number(l.montant), 0).toFixed(2),
      };
    } else {
      prixImpossible = application.erreur;
    }
  }

  // --- 3 bis. Sans prix, le travail s'écrit quand même ---------------------
  //
  // **Le défaut du 7 août 2026, et le mot du patron : « le devis ne comporte
  // aucune ligne, gros bug ».** Il dicte « taille d'allégement sur marronnier,
  // suppression des grosses charpentières champignonnées, broyage des déchets,
  // évacuation du gros bois », arrive sur son devis — et le document est vide.
  //
  // Le refus de chiffrer était juste : il n'avait dit ni durée ni équipe, et
  // inventer un prix est ce que ce produit ne fera jamais (`docs/AGENT.md` §3).
  // Mais **refuser un prix n'est pas refuser le travail.** Le devis aurait dû
  // porter ses quatre prestations, prix à compléter — il n'avait plus qu'à les
  // remplir. À la place, sa dictée avait disparu.
  //
  // **Les lignes sortent « à chiffrer », plus à 0 €** (migration 0070). Un zéro
  // affiché comme un montant se lit « gratuit » : c'est une décision là où il
  // n'y a qu'une ignorance, et le devis pouvait partir ainsi. Le travail reste
  // visible, la quantité dictée aussi, et le devis attend son prix.
  if (prixImpossible && (await listerLignesPrix(ctx, chantierId)).length === 0) {
    // **Le même découpage que lorsqu'un prix existe.** Une ligne par prestation
    // dictée était le premier réflexe, et il était faux : le patron aurait vu
    // « abattage », « broyage », « évacuation » sur trois lignes séparées, puis
    // aurait dû les réunir à la main — l'inverse exact de sa règle.
    const prestations = await listerPrestationsDuDevis(ctx, chantierId);
    const aEcrire = lignesVendables(prestations).lignes;
    // **Ce qu'il a dicté de la façon de faire descend sous le nom, prix ou
    // pas** (`src/lib/detail-de-la-ligne.ts`, la règle de la ligne chiffrée).
    // Sur son compte neuf, le 6 décembre 2026, « Taille de cohabitation avec la
    // maison » sous son pin ne passait que parce qu'un prix inventé envoyait le
    // devis par l'autre chemin.
    const detailDe = new Map(prestations.map((p) => [p.id, p.detail]));
    const formeDe = new Map(prestations.map((p) => [p.id, p.miseEnForme]));
    for (const vendable of aEcrire) {
      // La quantité PHYSIQUE survit même sans prix : une haie de 800 ml qu'on
      // ne sait pas chiffrer reste une haie de 800 ml, et c'est ce qu'il
      // regardera pour poser son montant.
      const q = quantiteCommerciale(vendable.prestations);
      const libelle = libelleAvecDetail(
        vendable.libelle,
        vendable.prestations.map((p) => (p.id ? detailDe.get(p.id) : null))
      );
      const ligne = await ajouterLignePrix(ctx, chantierId, libelle, "0", {
        quantite: q.quantite,
        unite: q.unite,
        prixUnitaire: "0",
        aChiffrer: true,
        // La forme qu'il a dictée (gras, taille) habille la ligne qui vend ses prestations.
        miseEnForme: habillerLeLibelle(
          libelle,
          vendable.prestations.map((p) => (p.id ? formeDe.get(p.id) : null))
        ),
      });
      // Le même lien que sur une ligne chiffrée : ces prestations-là sont bien
      // vendues par cette ligne, même si son prix reste à poser. Les
      // identifiants viennent du découpage — plus du rapprochement par texte.
      try {
        const ids = vendable.prestations.map((p) => p.id).filter((id): id is string => !!id);
        await lierPrestationsALaLigne(
          ctx,
          ligne.id,
          ids.length > 0 ? ids : await prestationsDuLibelle(ctx, chantierId, vendable.libelle)
        );
      } catch {
        // Jamais bloquant — un devis vaut mieux qu'un lien.
      }
    }
    // **Le matériel dicté part aussi, « à chiffrer »** — sa réponse du
    // 19 octobre 2026 : *« il me met les 3 sacs de ciment dans le devis, pas de
    // prix, et à côté il me marque à chiffrer comme il fait avec les autres »*.
    // Ses lignes viennent de la proposition (`completerParSesAchats`) : elles
    // ne vendent aucune prestation, et leur quantité dictée y est déjà.
    //
    // **Et la main d'œuvre dictée sans prix du jour** (6 décembre 2026) : elle
    // ne vend aucune prestation non plus. Elle garde ce qui fait d'elle de la
    // main d'œuvre, sans quoi « dont main d'œuvre HT » ne la compterait pas une
    // fois son prix posé, et la feuille ne se rouvrirait pas sur ses hommes.
    for (const m of proposition?.lignes.filter((l) => l.prestationIds.length === 0 && l.montant === null) ?? []) {
      await ajouterLignePrix(ctx, chantierId, m.libelle, "0", {
        quantite: m.quantite,
        unite: m.unite,
        prixUnitaire: "0",
        aChiffrer: true,
        mainDoeuvre: m.mainDoeuvre,
        hommesMainDoeuvre: m.hommesMainDoeuvre,
      });
    }
    // **Ce qui vient d'être écrit ne s'annonce plus en une phrase.** Elle disait
    // « En attendant, vos 2 prestations sont inscrites sur le devis : il ne
    // reste qu'à poser les prix » — et sous elle, un bouton disait déjà
    // « Ouvrir le devis et poser les prix ». Le patron, le 30 août 2026 :
    // *« beaucoup beaucoup trop long, aucun utilisateur va lire tout ça »*.
    // Elle écrivait aussi « vos 1 prestation », faute qu'on ne voyait plus.
  }

  // --- 4. Le devis ---------------------------------------------------------
  const lignes = await listerLignesPrix(ctx, chantierId);
  // **Cette dictée a fait son devis.** S'il en retire ensuite toutes les
  // lignes, c'est son choix : la page ne la relance plus (`devisAPreparer`,
  // sa panne du 9 décembre 2026). Posé ici, au seul endroit où tous les
  // chemins de la chaîne se rejoignent, ses questions répondues ou passées,
  // et seulement si des lignes existent.
  if (lignes.length > 0) await marquerDevisPrepare(ctx, chantierId);
  // La même fonction que l'écran Prix : un devis sans ligne exploitable ne se
  // déclare pas « prêt », et son jalon de prix n'est pas posé.
  if (peutPreparerLaPiece(lignes).possible) {
    await marquerPrixValide(ctx, chantierId);
  }
  const devis = await getOuCreerDevisBrouillon(ctx, chantierId);

  // **La photographie de ce qu'Atlas a proposé, avant toute retouche.**
  //
  // Le patron, le 7 août 2026 : « comment je fais pour le nourrir et qu'il
  // apprenne de ces erreurs ? » Sans cette photographie, on saurait plus tard ce
  // qu'il a écrit — jamais ce qu'il a CHANGÉ. Or c'est l'écart qui enseigne :
  // « proposé 1 020 € sur une ligne → retenu 850 € + 250 € sur deux lignes ».
  //
  // Jamais bloquant : ne pas savoir retenir une leçon ne doit pas empêcher de
  // préparer un devis. L'apprentissage ne gêne pas le travail.
  try {
    const note = await getNoteVocale(ctx, chantierId);
    await noterPropositionDictee(
      ctx,
      chantierId,
      note?.transcription ?? "",
      lignes.map((l) => ({ libelle: l.libelle, montant: l.montant }))
    );
  } catch {
    // Volontairement silencieux : voir ci-dessus.
  }

  const aVerifier = [
    ...(vues.aSignaler ?? []),
    ...(contenu?.ambiguites ?? []),
    ...(contenu?.informationsManquantes ?? []),
    ...prixSansQuantite(contenu?.prestations ?? []),
  ];

  return {
    statut: "prepare",
    rapport: {
      lecture: vues.lecture,
      prestations,
      materiel,
      dureePrevue: contenu?.dureePrevue ?? null,
      tailleEquipe: contenu?.tailleEquipe ?? null,
      prix,
      prixImpossible,
      aVerifier,
      totalHt: devis.totalHt,
      devisId: devis.id,
    },
  };
}
