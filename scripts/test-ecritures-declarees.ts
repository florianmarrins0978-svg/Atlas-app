/**
 * ─── TOUTE ACTION QUI ÉCRIT LE DÉCLARE, PAR UNE SEULE PORTE ────────────────
 *
 * **Sa remarque du 16 décembre 2026 :** *« quand je clique sur aperçu et que
 * je reviens en arrière, le gras souligné du devis a disparu »*. Le même soir,
 * la même racine ailleurs : un mot du catalogue absent au retour, un message
 * de devis remis à l'ancien en base (`test-retour-apres-ecriture-e2e.ts`).
 *
 * Au retour, l'écran ressort tel qu'il a été rendu tant qu'aucune écriture n'a
 * dit qu'il avait changé, et le geste suivant réécrit en base ce qu'il montre
 * (`ARCHITECTURE.md` §391, §712, §713). Deux cents actions ne le disaient pas,
 * et celles qui le disaient le disaient de trois façons.
 *
 * Les suites navigateur éprouvent des gestes ; celle-ci tient la règle pour la
 * prochaine action qu'on écrira, dans TOUS les fichiers d'action :
 *
 * 1. chaque action exportée appelle `declarerLEcriture()` après son écriture,
 *    elle-même ou par une fonction du même fichier qui l'appelle, ou dit ici
 *    pourquoi elle n'a rien à déclarer ;
 * 2. personne d'autre ne parle au cache de Next.js (`next/cache`) : une
 *    seconde façon de déclarer serait celle qu'on oublie ;
 * 3. la déclaration ne vit que dans les fichiers d'action : appelée pendant le
 *    rendu d'un écran, elle lève.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const RACINE = "src";
const PORTE = "src/server/declarer-l-ecriture.ts";
const DECLARATION = "declarerLEcriture()";

const LIT = "Elle lit, et n'écrit rien.";
const COOKIE =
  "Elle pose ou retire le cookie de session : Next.js relit alors l'écran et vide l'historique de lui-même, et une déclaration après lui le restreindrait.";
const CODE = "Elle n'écrit qu'un code ou un défi à usage unique, qu'aucun écran ne montre.";
const PUBLIC =
  "Le visiteur du lien lit sa confirmation dans le formulaire : relue aussitôt, la page la remplacerait par l'écran « déjà répondu » avant qu'il l'ait vue.";

/**
 * Les actions qui n'ont rien à déclarer, par fichier, chacune avec sa raison.
 * Une raison dit ce que l'action fait, pas ce qu'elle ne fait pas : « elle
 * lit » se vérifie en la lisant.
 */
const SANS_DECLARATION: Record<string, Record<string, string>> = {
  "src/app/assistant/actions.ts": {
    lireFilAction: LIT,
    dicterQuestionAction: "Elle transcrit la dictée et rend le texte : c'est la question posée ensuite qui écrit.",
    regarderPhotoAction: "Elle regarde la photo et rend ce qu'elle y lit, sans rien enregistrer.",
  },
  "src/app/chantiers/[id]/devis-complet/actions.ts": {
    dicterRetouchesDevisAction: "Elle rend ce qu'elle a compris de la dictée, et ne touche aucune ligne : c'est appliquerRetouchesAction qui écrit.",
  },
  "src/app/chantiers/[id]/export/actions.ts": {
    verifierJourProposeAction: "Elle lit le planning, et n'écrit rien.",
    preparerEnvoiAction: "Elle recompose le brouillon depuis des lignes que les gestes de l'écran ont déjà écrites et déclarées, comme le rendu de l'écran le fait lui-même ; la déclarer relirait la page entière à chaque durée changée.",
    enregistrerCoordonneeClientAction: "Elle précède l'ouverture de la messagerie, qu'iOS refuse quand elle tarde après le geste (ouvrir-messagerie.ts) ; l'écran porte déjà la coordonnée écrite, et un retour qui la montrerait absente la redemanderait sans rien écraser.",
  },
  "src/app/chantiers/[id]/informations/actions.ts": {
    chargerBrouillonAction: LIT,
    extraireInformationsAction: "Elle rend une proposition sans écrire : c'est appliquerExtractionAction qui écrit.",
  },
  "src/app/chantiers/[id]/prix/actions.ts": {
    calculerPropositionPrixAction: "Elle calcule une proposition de prix et la rend, sans rien enregistrer : c'est appliquerPropositionPrixAction qui écrit.",
  },
  "src/app/chantiers/nouveau/actions.ts": {
    dicterCoordonneesAction: "Elle rend ce qu'elle a compris de la dictée, et n'écrit rien : c'est creerChantierAction qui écrit.",
    reconnaitreLeClientAction: LIT,
    chantierDuClientAFacturerAction: LIT,
  },
  "src/app/clients/[id]/actions-hivernage.ts": {
    cePlanningPorteAction: LIT,
  },
  "src/app/clients/actions.ts": {
    apercuSuppressionClientsAction: "Elle compte ce qu'une suppression emporterait, et n'écrit rien.",
  },
  "src/app/clients/importer/actions.ts": {
    piecesDeLEnvoiAction: LIT,
  },
  "src/app/comptable/[jeton]/actions.ts": {
    signerAttestationAction: "La feuille joue sa confirmation, puis le dossier se relit quand elle s'achève (`signee`, Verification.tsx) : relu avant, il la couperait.",
  },
  "src/app/comptable/clients/[acces]/[dossier]/verifier/actions.ts": {
    signerAttestationAuCabinetAction: "La même feuille que par le lien (`signerAttestationAction`) : elle joue sa confirmation, puis le dossier se relit quand elle s'achève.",
  },
  "src/app/comptable/connexion/actions.ts": {
    recevoirUnCodeComptableAction: CODE,
    entrerComptableAction: COOKIE,
    seDeconnecterComptableAction: COOKIE,
  },
  "src/app/contrat/[jeton]/actions.ts": {
    repondreContratAction: PUBLIC,
  },
  "src/app/contrat/dates/[jeton]/actions.ts": {
    validerDatesAction: PUBLIC,
  },
  "src/app/creer-un-compte/actions.ts": {
    creerLeCompteAction: COOKIE,
    etatDuSiretAction: LIT,
  },
  "src/app/devis/[jeton]/actions.ts": {
    repondreAction: PUBLIC,
  },
  "src/app/factures/[jeton]/actions.ts": {
    noterOuvertureAction: "Elle note que le visiteur a ouvert son lien : rien de ce qu'il voit n'en dépend.",
  },
  "src/app/login/actions.ts": {
    connexionAction: COOKIE,
    defiConnexionAction: CODE,
    connexionParCleAction: COOKIE,
    deconnexionAction: COOKIE,
    entrerAvecAction: COOKIE,
  },
  "src/app/login/code/actions.ts": {
    codeAction: COOKIE,
  },
  "src/app/mot-de-passe-oublie/actions.ts": {
    recevoirUnCodeAction: CODE,
    verifierLeCodeOublieAction: CODE,
    choisirLeMotDePasseAction: COOKIE,
  },
  "src/app/paysage/arrosage/actions-fournisseurs.ts": {
    prixDesFournisseursAction: LIT,
    lireLeDevisDuPlanAction: "Elle lit le devis du fournisseur et rend ses lignes, sans rien enregistrer.",
  },
  "src/app/paysage/arrosage/actions.ts": {
    lireLeCroquis: "Elle rend le plan sans l'enregistrer. Sa seule écriture est la prise du plan offert, et relue aussitôt, la porte de l'outil (`OuvertParLaFormule`) se refermerait sur le plan qu'il vient de recevoir.",
    discuterDuPlan: "Elle refait le plan d'après ce qu'il demande, sans l'enregistrer.",
  },
  "src/app/paysage/dossiers-arrosage/actions.ts": {
    sesDossiersAction: LIT,
    sesClientsAction: LIT,
  },
  "src/app/planning/acomptes-actions.ts": {
    lireAcomptesDuChantierAction: LIT,
  },
  "src/app/planning/actions.ts": {
    demandeDAccordAction: "Elle lit la demande d'accord à ouvrir, et n'écrit rien.",
    tachesDuChantierAction: LIT,
    chercherDesClientsAction: LIT,
  },
  "src/app/planning/fiche-securite-actions.ts": {
    etatDeLaFicheAction: LIT,
    ouvrirLaFicheAction: "La page de la fiche l'appelle pendant son propre rendu : ce qu'elle écrit (la fiche ouverte, le chantier situé) est ce que la page montre déjà, et une déclaration pendant un rendu lèverait.",
  },
  "src/app/planning/retour-actions.ts": {
    etatDuRetourAction: LIT,
  },
  "src/app/prevenir-du-nouvel-iban.ts": {
    listerAPrevenirAction: LIT,
  },
  "src/app/reglages/abonnement/actions.ts": {
    ouvrirLeGuichetAction: "Elle ouvre le guichet du prestataire de paiement et rend son adresse, sans rien enregistrer.",
  },
  "src/app/reglages/actions.ts": {
    analyserFichierTarifsAction: "Elle lit le fichier et le rapproche des tarifs, sans rien enregistrer : c'est appliquerImportTarifsAction qui écrit.",
    mettreAJourApplicationAction: "Elle met à jour le code et la base du banc d'essai, pas une donnée d'écran : l'écran dit lui-même l'issue, et le serveur repart sur la version neuve.",
    derniereIssueMiseAJour: LIT,
    lireCalendrierEcoleAction: "Elle lit le calendrier et rend ses périodes, sans rien enregistrer.",
  },
  "src/app/reglages/agenda/actions.ts": {
    demarrerRaccordementAction: "Elle pose le témoin du retour puis part chez Google : un cookie qui change fait relire l'écran par Next.js lui-même.",
    listerAgendasAppleAction: LIT,
  },
  "src/app/reglages/banque/actions.ts": {
    relierBanqueAction: "Elle pose le témoin du retour puis part chez la banque : un cookie qui change fait relire l'écran par Next.js lui-même.",
  },
  "src/app/reglages/connexion/actions.ts": {
    deconnecterPartoutAction: "Elle ferme toutes les sessions, la sienne comprise : l'écran part aussitôt vers la route qui efface les cookies, et relu avant, il serait refusé faute de session.",
    defiEnregistrementAction: CODE,
  },
  "src/app/reglages/connexion/double-verification-actions.ts": {
    commencerActivationAction: "Elle prépare un secret en attente du premier code, qu'aucun écran ne relit : rien ne s'allume avant confirmerActivationAction.",
  },
  "src/app/reglages/connexion/preuve-actions.ts": {
    prouverParMotDePasseAction: "Elle note sur la session une preuve récente, qu'aucun écran ne montre.",
    preuveDejaRecenteAction: LIT,
  },
  "src/app/reglages/fournisseurs/actions.ts": {
    lireUnDevisSansSocieteAction: "Elle lit le devis reçu et propose sa société, sans rien enregistrer.",
    lireUneEtiquetteAction: "Elle lit l'étiquette et rend ce qu'elle porte, sans rien garder : c'est ajouterLEtiquetteAction qui écrit.",
  },
  "src/app/reglages/idee/actions.ts": {
    transcrireIdeeAction: "Elle transcrit la dictée et rend le texte : c'est envoyerIdeeAction qui écrit.",
  },
  "src/app/reglages/identite/actions.ts": {
    ficheDuRegistreAction: "Elle lit la fiche du registre et rend ce qu'elle y trouve, sans rien enregistrer.",
  },
  "src/app/reglages/notifications/actions.ts": {
    envoyerUnEssaiAction: "Elle envoie une notification d'essai au téléphone, sans rien changer à ce que l'écran montre.",
  },
  "src/app/reponses-virements.ts": {
    confirmerVirementAction: "L'écran choisit quand se relire (`relire`, ReponseVirement.tsx) : relu aussitôt, l'accueil retirerait la carte avant qu'il ait lu ce qui s'est passé, et le bouton Annuler avec elle.",
    ecarterVirementAction: "L'écran choisit quand se relire (`relire`, ReponseVirement.tsx) : relu aussitôt, l'accueil retirerait la carte avant qu'il ait lu ce qui s'est passé, et le bouton Annuler avec elle.",
    defaireVirementAction: "L'écran choisit quand se relire (`relire`, ReponseVirement.tsx) : relu aussitôt, l'accueil retirerait la carte avant qu'il ait lu ce qui s'est passé, et le bouton Annuler avec elle.",
  },
  "src/app/termines/comptable/actions.ts": {
    abandonnerFactureHorsAtlasAction: "Elle efface une pièce déposée que rien ne référence encore, et qu'aucun écran ne montre.",
  },
  "src/app/termines/tva/actions.ts": {
    contexteAutoliquidationAction: LIT,
    achatACorrigerAction: "Elle lit le ticket que la feuille rouvre, et n'écrit rien : c'est corrigerAchatAction qui écrit.",
    rangerTicketAction: "Elle range la photo du ticket et rend sa lecture : c'est ajouterAchatAction qui écrit l'achat.",
    rangerPhotoSeuleAction: "Elle range la photo d'un ticket déjà saisi : c'est joindrePhotoAchatAction qui la joint à l'achat.",
  },
  "src/app/verifier-email/actions.ts": {
    verifierLeCodeAction: "Elle ouvre la suite du parcours d'entrée : l'écran qui la porte part aussitôt vers les conditions, et relu pendant le geste il y partirait deux fois.",
    renvoyerLeCodeAction: CODE,
  },
};

/** Le code, sans ses commentaires : un commentaire ne déclare rien. */
const sansCommentaires = (code: string) => code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/[^\n]*/g, "$1");

function tousLesFichiers(dossier: string): string[] {
  return readdirSync(dossier, { recursive: true, encoding: "utf8" })
    .filter((f) => /\.(ts|tsx)$/.test(f))
    .map((f) => join(dossier, f));
}

const estUnFichierDAction = (source: string) => /^\s*["']use server["'];?/.test(source);

/** Les actions exportées d'un fichier qui ne déclarent pas leur écriture. */
function quiNeDeclarentRien(source: string): string[] {
  // Une fonction du fichier qui déclare (les règlements de la facture passent
  // tous par une seule) vaut déclaration pour l'action qui l'appelle.
  const relais = [...source.matchAll(/^(?:async )?function (\w+)[\s\S]*?^\}/gm)]
    .filter((m) => sansCommentaires(m[0]).includes(DECLARATION))
    .map((m) => m[1]);
  const muettes: string[] = [];
  for (const morceau of source.split(/^export /m).slice(1)) {
    const nom = /^async function (\w+)/.exec(morceau)?.[1];
    if (!nom) continue;
    // L'action s'arrête à la déclaration suivante, exportée ou non : le corps
    // d'une fonction du fichier qui la suit n'est pas le sien (vu le
    // 20 décembre 2026, une lecture passait pour déclarer par son voisin).
    const fin = morceau.slice(1).search(/^(?:async function|function|const|let|type|interface|class) /m);
    const code = sansCommentaires(fin === -1 ? morceau : morceau.slice(0, fin + 1));
    const declare = code.includes(DECLARATION) || relais.some((r) => new RegExp(`\\b${r}\\(`).test(code));
    if (!declare) muettes.push(nom);
  }
  return muettes;
}

let echecs = 0;
function cas(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

const fichiers = tousLesFichiers(RACINE).map((f) => ({ f, source: readFileSync(f, "utf8") }));
const fichiersDAction = fichiers.filter(({ source }) => estUnFichierDAction(source));

console.log("Toute action qui écrit le déclare, par une seule porte :");

cas("le contrôle sait échouer : une action muette est désignée, une action qui déclare ne l'est pas", () => {
  const exemple = [
    "export async function muetteAction(id: string) {\n  await ecrire(id);\n  // declarerLEcriture();\n}\n",
    "export async function bavardeAction(id: string): Promise<{ ok: true }> {\n  await ecrire(id);\n  declarerLEcriture();\n  return { ok: true };\n}\n",
    "async function parLeRelais(fn: () => Promise<void>) {\n  await fn();\n  declarerLEcriture();\n}\n",
    "async function relaisMuet(fn: () => Promise<void>) {\n  await fn();\n}\n",
    "export async function relayeeAction(id: string) {\n  return parLeRelais(() => ecrire(id));\n}\n",
    "export async function malRelayeeAction(id: string) {\n  return relaisMuet(() => ecrire(id));\n}\n",
    "export type Forme = { ok: true };\n",
    // Une lecture suivie d'un relais qui déclare : le corps du relais n'est pas le sien.
    "export async function lectureAction(id: string) {\n  return lire(id);\n}\n",
    "async function relaisQuiSuit(fn: () => Promise<void>) {\n  await fn();\n  declarerLEcriture();\n}\n",
  ].join("\n");
  assert.deepEqual(quiNeDeclarentRien(exemple), ["muetteAction", "malRelayeeAction", "lectureAction"]);
});

cas("le contrôle trouve bien les fichiers d'action", () => {
  // Une recherche qui ne trouverait rien rendrait un vert sur rien (`CLAUDE.md` §5).
  assert.ok(fichiersDAction.length >= 70, `seulement ${fichiersDAction.length} fichiers d'action trouvés`);
  assert.ok(fichiersDAction.some(({ f }) => f.endsWith(join("devis-complet", "actions.ts"))));
});

for (const { f, source } of fichiersDAction) {
  const dispenses = SANS_DECLARATION[f] ?? {};
  const muettes = quiNeDeclarentRien(source).filter((nom) => !(nom in dispenses));
  if (muettes.length === 0) continue;
  cas(`${f} : chaque action exportée déclare son écriture, ou dit pourquoi elle n'a rien à déclarer`, () => {
    assert.deepEqual(
      muettes,
      [],
      `Ces actions ne déclarent pas leur écriture : au retour, l'écran les montrera d'avant et le geste ` +
        `suivant les défera (§712). Appeler declarerLEcriture() après l'écriture, ou dire pourquoi ici : ` +
        muettes.join(", ")
    );
  });
}

cas("chaque action dispensée de déclarer existe encore, dans son fichier", () => {
  const disparues: string[] = [];
  for (const [f, dispenses] of Object.entries(SANS_DECLARATION)) {
    const source = fichiersDAction.find((x) => x.f === f)?.source ?? "";
    for (const nom of Object.keys(dispenses)) {
      if (!new RegExp(`^export async function ${nom}\\b`, "m").test(source)) disparues.push(`${f} : ${nom}`);
    }
  }
  assert.deepEqual(disparues, [], `Exception pour une action qui n'existe plus : ${disparues.join(", ")}`);
});

cas("une action dispensée ne déclare pas en douce : sa raison dirait faux", () => {
  const menteuses: string[] = [];
  for (const [f, dispenses] of Object.entries(SANS_DECLARATION)) {
    const source = fichiersDAction.find((x) => x.f === f)?.source ?? "";
    const muettes = quiNeDeclarentRien(source);
    for (const nom of Object.keys(dispenses)) if (!muettes.includes(nom)) menteuses.push(`${f} : ${nom}`);
  }
  assert.deepEqual(menteuses, [], `Dispensées, et pourtant elles déclarent : ${menteuses.join(", ")}`);
});

cas("personne d'autre ne parle au cache de Next.js : une seule façon de déclarer", () => {
  const autres = fichiers
    .filter(({ f, source }) => f !== PORTE && /from\s+["']next\/cache["']/.test(sansCommentaires(source)))
    .map(({ f }) => f);
  assert.deepEqual(autres, [], `Ces fichiers importent next/cache : déclarer passe par ${PORTE}. ${autres.join(", ")}`);
});

cas("la déclaration ne vit que dans les fichiers d'action : pendant un rendu, elle lèverait", () => {
  const ailleurs = fichiers
    .filter(({ f, source }) => f !== PORTE && !estUnFichierDAction(source) && sansCommentaires(source).includes("declarerLEcriture"))
    .map(({ f }) => f);
  assert.deepEqual(ailleurs, [], `declarerLEcriture hors d'un fichier d'action : ${ailleurs.join(", ")}`);
});

if (echecs) {
  console.error(`\n${echecs} cas en échec.`);
  process.exit(1);
}
console.log("\nTous les cas passent.");
