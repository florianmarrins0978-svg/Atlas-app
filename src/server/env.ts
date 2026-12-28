// Point d'entrée UNIQUE pour toute variable d'environnement métier. Aucun
// autre module ne doit lire process.env directement. Échoue immédiatement et
// clairement si une variable obligatoire manque ou est mal formée — jamais un
// repli silencieux vers un comportement de développement en production.

import { estBancDEssai } from "../profil-banc";
import { COURRIEL_DE_CAUSE } from "../lib/contact-cause";

export type FournisseurStockage = "local" | "s3";

export type Env = {
  nodeEnv: "development" | "test" | "production";
  databaseUrl: string;
  authSecret: string;
  llmProvider: string;
  transcriptionProvider: string;
  anthropicApiKey?: string;
  openaiApiKey?: string;
  geminiApiKey?: string;
  deepgramApiKey?: string;
  googleApiKey?: string;
  /**
   * Adresses des fournisseurs, surchargeables **pour les essais uniquement**.
   *
   * Elles existent parce qu'aucune suite ne pouvait éprouver l'appel réel :
   * sans elles, vérifier qu'on envoie la bonne requête et qu'on lit bien la
   * réponse supposait d'appeler le vrai service, avec une vraie clé, et de le
   * payer. Les suites lancent désormais un serveur local et pointent ici.
   * En l'absence de valeur, ce sont les adresses officielles — jamais une
   * adresse devinée.
   */
  anthropicBaseUrl: string;
  openaiBaseUrl: string;
  stockageProvider: FournisseurStockage;
  s3?: {
    bucket: string;
    region: string;
    endpoint?: string;
    accessKeyId: string;
    secretAccessKey: string;
  };
  /** Connexions simultanées à PostgreSQL, par instance. Voir `db/client.ts`. */
  poolMax: number;

  /**
   * Combien de mandataires de CONFIANCE se trouvent devant Atlas. `0` = aucun.
   *
   * **Pourquoi ce réglage existe** (audit du 23 août 2026, constat C1) : la
   * limitation des tentatives de connexion se calait sur la première valeur de
   * `x-forwarded-for` — un en-tête que celui qui frappe écrit lui-même. Il
   * suffisait donc de le changer à chaque essai pour repartir d'un compteur
   * neuf, et la protection n'existait pas.
   *
   * Une adresse transmise ne vaut que par le mandataire qui l'a écrite. Ce
   * nombre dit lequel : la liste se lit par la droite, chaque mandataire y
   * ajoutant l'adresse de qui s'est connecté à lui. **Sans ce réglage, aucune
   * valeur transmise n'est retenue** — jamais de confiance devinée.
   *
   * À poser en production : le nombre de mandataires de confiance (1 pour un
   * hébergeur ordinaire). Voir `src/app/login/actions.ts`.
   */
  proxySauts: number;
  /**
   * `ATLAS_RP_ID` — le domaine sous lequel « Ouvrir avec Face ID » enregistre
   * les clés d'appareil.
   *
   * **Obligatoire en production**, et refusée autrement : une clé WebAuthn est
   * attachée à un domaine, et le déduire de l'hôte annoncé reviendrait à croire
   * un en-tête que le client écrit — la faute que ce dépôt vient de fermer sur
   * `x-forwarded-for`. Hors production, l'hôte de la requête suffit : l'adresse
   * du banc change à chaque espace de travail. Voir
   * `src/lib/origine-webauthn.ts`.
   */
  rpId?: string;

  // ── Entrer par Google ou par Apple (10 septembre 2026) ───────────────────
  //
  // **Les quatre sont OPTIONNELLES, et la porte le sait.** Tant qu'une paire
  // n'est pas posée, son bouton ne s'affiche pas : un bouton qui ne peut pas
  // aboutir est pire qu'un bouton absent (`src/lib/fournisseurs-connexion.ts`).
  // Rien n'est deviné, rien ne casse — la connexion par mot de passe et par
  // Face ID est inchangée.
  //
  // Elles ne peuvent pas naître ici : elles s'ouvrent chez Google (gratuit) et
  // chez Apple (compte développeur payant). Voir `docs/A-FAIRE.md`.
  googleClientId?: string;
  googleClientSecret?: string;
  appleClientId?: string;
  appleClientSecret?: string;

  redisUrl?: string;
  cronSecret?: string;

  /**
   * LES CLÉS DES NOTIFICATIONS SUR LE TÉLÉPHONE (Web Push, 9 décembre 2026).
   * Une paire par installation : le navigateur s'abonne avec la publique, et
   * n'accepte que les messages signés par la privée. Absentes, l'écran le dit
   * (« Indisponible ») et rien ne part : aucune clé ne s'invente ici, une clé
   * changée en cours de route rendrait muets tous les téléphones abonnés.
   * Sur son espace, `scripts/banc.mjs` les crée une fois et les garde.
   */
  vapid?: { publique: string; privee: string; sujet: string };

  /**
   * QUI ENVOIE LES E-MAILS — le code de vérification d'une adresse, pour
   * l'instant (14 septembre 2026). `brevo` avec sa clé, ou `dev`, qui n'envoie
   * rien et écrit le code dans le journal du serveur. Même modèle que
   * `llmProvider` : la clé décide, la variable explicite l'emporte.
   */
  courrielProvider: "brevo" | "dev";
  brevoApiKey?: string;
  /** L'adresse expéditrice, vérifiée chez Brevo — sans elle, Brevo refuse l'envoi. */
  courrielExpediteur?: string;

  // ── Le paiement de l'abonnement (9 septembre 2026) ───────────────────────
  //
  // **Les trois sont OPTIONNELLES, et c'est délibéré.** Le compte Stripe
  // n'existe pas encore : sans elles, l'écran « Abonnement » le DIT — il
  // n'offre pas un bouton qui échouerait. Un écran qui promet un paiement
  // impossible est pire qu'un écran qui annonce qu'il n'est pas branché.
  //
  // **Aucune ne porte le mot « stripe » dans le type**, seulement dans le nom
  // de la variable : le jour où l'on change de prestataire, c'est
  // `src/server/paiement/` qui change, pas tout ce qui lit `getEnv()`.

  /** `ATLAS_PAIEMENT_CLE` — la clé secrète (`sk_…`). Ne sort JAMAIS du serveur. */
  paiementCleSecrete?: string;
  /**
   * L'identité d'ATLAS sur ses propres factures d'abonnement (5 novembre
   * 2026, `src/lib/facture-atlas.ts`). Absentes, aucune facture ne part, et
   * le refus se journalise : rien ne s'invente sur une pièce comptable.
   */
  vendeurAtlas: {
    nom: string | null;
    adresse: string | null;
    siret: string | null;
    numeroTva: string | null;
    email: string | null;
  };
  /**
   * `ATLAS_PAIEMENT_SECRET_CROCHET` — le secret du crochet (`whsec_…`).
   *
   * **Ce n'est pas la même chose que la clé**, et les confondre ouvrirait
   * l'adresse publique du crochet à qui possède la clé publique. Elles sont
   * donc distinctes ici, comme chez Stripe.
   */
  paiementSecretCrochet?: string;
  /**
   * `ATLAS_URL_PUBLIQUE` — l'adresse à laquelle le patron revient après avoir
   * payé.
   *
   * **Elle ne se déduit PAS de la requête.** L'hôte annoncé est écrit par
   * celui qui frappe : le déduire ferait renvoyer le patron, après paiement,
   * vers une adresse choisie par un tiers. C'est le même raisonnement que
   * `ATLAS_RP_ID` juste au-dessus.
   */
  urlPublique?: string;

  // ── La plateforme de facture électronique (5 novembre 2026) ─────────────
  //
  // **Optionnelles, et c'est ce qui cache la rubrique.** L'API commune des
  // plateformes (AFNOR XP Z12-013) a une adresse PAR plateforme ; tant qu'Atlas
  // ne connaît pas celle de Pennylane, « Facture électronique » ne s'offre pas :
  // une porte qui refuse se lit comme une panne (`ARCHITECTURE.md` §555).

  /** `ATLAS_PENNYLANE_FLUX_URL` : le service des flux de l'API commune chez Pennylane. */
  pennylaneFluxUrl?: string;
  /** `ATLAS_PENNYLANE_JETON_URL` : où un identifiant et son secret s'échangent contre un jeton. */
  pennylaneJetonUrl?: string;
  /** `ATLAS_PENNYLANE_ANNUAIRE_URL` : son annuaire (« Directory Service »), d'où se lit l'adresse du client. */
  pennylaneAnnuaireUrl?: string;
  sentryDsn?: string;
  sentryEnvironment: string;
  releaseVersion?: string;
  /**
   * Version affichée au patron (« 04/08/2026 21:12, b05e282 »), posée par
   * `.devcontainer/demarrer.sh`. Faite pour être lue sur une capture d'écran :
   * elle répond à « quelle version essayez-vous ? » sans avoir à la poser.
   * Absente hors banc d'essai — on dit alors « inconnue » plutôt que d'inventer.
   */
  versionAffichee?: string;
  logLevel: string;
  /**
   * Vrai quand cette installation est un banc d'essai déclaré.
   * L'écran s'en sert pour le DIRE : un banc qu'on prend pour la vraie
   * application, c'est un devis d'essai envoyé à un vrai client.
   */
  bancDEssai: boolean;

  // ── Diagnostic végétal (20 août 2026) ────────────────────────────────────
  //
  // **Trois réglages qui existent pour ne pas enfermer Atlas.** Sa règle :
  // *« l'architecture doit rester indépendante du fournisseur afin qu'un moteur
  // spécialisé puisse être ajouté ou remplacé ultérieurement sans reconstruire
  // le module »*.

  /**
   * Qui REGARDE les photos — distinct de qui rédige.
   *
   * Sans valeur, c'est `llmProvider` : sa configuration actuelle marche donc
   * sans qu'il ait rien à poser. Avec une valeur, le diagnostic part chez un
   * autre fournisseur que la rédaction des devis — ce qui permet d'en changer,
   * d'en couper un sans couper l'autre, ou de comparer les deux sur les mêmes
   * photos.
   */
  visionProvider: string;

  /**
   * Le nom du modèle qui regarde.
   *
   * **Il était écrit EN DUR dans le fournisseur Anthropic** (`claude-sonnet-4-6`),
   * ce qui obligeait à rebâtir l'application pour en changer. Absent ici, le
   * fournisseur garde son défaut : rien ne change pour l'existant.
   */
  visionModele?: string;

  /**
   * Conservation des photos de diagnostic, en jours. `0` = ne jamais purger.
   *
   * Deux durées parce que les deux cas n'ont rien à voir : une photo libre n'a
   * plus d'utilité une fois le résultat rendu, une photo versée au dossier d'un
   * chantier est une pièce du dossier. Voir `src/lib/retention-diagnostic.ts`,
   * qui porte la règle — ici, il n'y a que les nombres.
   */
  photosDiagnosticRetentionJours?: string;
  photosDiagnosticRetentionJoursChantier?: string;
};

export class ErreurConfiguration extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ErreurConfiguration";
  }
}

/**
 * Une variable vide vaut une variable absente.
 *
 * **Ce piège a coûté cher.** Le patron avait posé ses clés d'API ; l'IA
 * restait débranchée. Une des causes : un conteneur qui transmet
 * `ANTHROPIC_API_KEY: ${ANTHROPIC_API_KEY:-}` déclare la variable **à vide**
 * quand elle n'existe pas côté hôte. `process.env.X ?? défaut` ne rattrape
 * PAS la chaîne vide — la configuration se croyait alors renseignée, et le
 * fournisseur refusait sans que rien ne l'explique. Tout ce qui est optionnel
 * passe donc par ici, et une valeur vide ressort `undefined`.
 */
function optionnel(nom: string): string | undefined {
  const valeur = process.env[nom]?.trim();
  return valeur ? valeur : undefined;
}

/**
 * Les deux clés ensemble, ou aucune : une moitié seule ne signerait rien que
 * le navigateur accepte, et l'écran dirait « Activé » sur un téléphone muet.
 * Le contact exigé par les services (RFC 8292) est l'adresse de Cause.
 */
function clesVapid(): Env["vapid"] {
  const publique = optionnel("VAPID_PUBLIC_KEY");
  const privee = optionnel("VAPID_PRIVATE_KEY");
  if (!publique || !privee) return undefined;
  return { publique, privee, sujet: `mailto:${COURRIEL_DE_CAUSE}` };
}

function requis(nom: string): string {
  const valeur = process.env[nom];
  if (!valeur || valeur.trim() === "") {
    throw new ErreurConfiguration(`Variable d'environnement obligatoire manquante : ${nom}`);
  }
  return valeur;
}

// Construit et valide la configuration une seule fois. Ne journalise JAMAIS
// une valeur — seulement le nom de la variable en cause en cas d'erreur.
function construireEnv(): Env {
  /**
   * **UNE VALEUR INATTENDUE SE REFUSE, ELLE NE SE RABAT PAS SUR
   * « development ».** Constat de l'audit final, 29 août 2026.
   *
   * La forme précédente — `(process.env.NODE_ENV as Env["nodeEnv"]) ?? "development"`
   * — acceptait n'importe quelle chaîne : le `as` est une affirmation du
   * développeur, jamais une vérification. `NODE_ENV=Production`, avec sa
   * majuscule, valait donc `development`.
   *
   * **Ce qu'une majuscule éteignait, d'un coup :** l'exigence d'`AUTH_SECRET`
   * (repli sur un secret écrit en dur), celle de `CRON_SECRET`, celle de Redis,
   * celle du stockage S3, le refus de l'IA simulée — et surtout la porte
   * `AUTH_TEST_UTILISATEUR_ID` (`session-ctx.ts`), qui redevient alors une
   * entrée sans mot de passe vers le compte de son choix.
   *
   * Un seul caractère de travers, et l'application démarre **sans une erreur**
   * dans une posture de développement en croyant servir la production. C'est le
   * défaut le plus silencieux qui soit : tout marche, et rien ne protège.
   *
   * `garde-seed.ts` tient déjà ce raisonnement pour l'effacement de la base —
   * « `NODE_ENV` ne suffit PAS, et c'est le cœur du dessin ». Il n'avait jamais
   * été appliqué à `NODE_ENV` lui-même.
   */
  const nodeEnvBrut = process.env.NODE_ENV;
  if (nodeEnvBrut !== undefined && !["development", "test", "production"].includes(nodeEnvBrut)) {
    throw new ErreurConfiguration(
      `NODE_ENV vaut « ${nodeEnvBrut} », qui n'est pas une valeur connue.\n` +
        "Les seules acceptées sont development, test et production, en minuscules.\n" +
        "Une valeur inattendue faisait basculer Cause en posture de développement sans le dire :\n" +
        "secret de session en dur, stockage local, IA simulée, et la porte de test rouverte."
    );
  }
  const nodeEnv = (nodeEnvBrut as Env["nodeEnv"]) ?? "development";
  // **`next start` impose `NODE_ENV=production`, même sur un banc d'essai.**
  // Sans cette distinction, la seule façon de servir une version BÂTIE serait
  // de détenir une clé d'IA facturée et un compartiment S3 — ce qu'aucun banc
  // n'a. On resterait donc à `next dev`, c'est-à-dire à trente-huit secondes
  // par écran. Voir `src/profil-banc.ts` pour ce que ce profil autorise, et
  // surtout pour ce qu'il n'autorise pas.
  const bancDEssai = estBancDEssai();
  const estProduction = nodeEnv === "production";

  /**
   * **Bâtir n'est pas déployer.**
   *
   * Découvert le 9 août 2026 en cherchant, pour la première fois, à mesurer la
   * vitesse réelle de l'application : `npm run build` était **impossible**.
   *
   *     ErreurConfiguration: LLM_PROVIDER vaut « dev » en production…
   *     Failed to collect page data for /api/agenda/google/retour
   *
   * `next build` se déclare `NODE_ENV=production` et importe chaque module pour
   * préparer les pages. Tout module qui lit la configuration à l'import —
   * `src/auth.ts` a besoin du secret de session pour construire NextAuth —
   * déclenchait donc les refus ci-dessous **pendant la compilation**. Résultat :
   * produire une version optimisée exigeait de détenir une clé d'IA facturée,
   * un compartiment S3 et un secret de tâche planifiée. Ni la CI, ni le banc
   * d'essai, ni personne ne pouvait le faire — et personne ne l'avait jamais
   * fait, ce qui est précisément pourquoi le défaut a vécu si longtemps.
   *
   * Ces refus protègent une application **qui sert des clients**, pas un
   * compilateur qui produit des fichiers. On les suspend donc pendant la
   * construction, et pendant elle seule : au démarrage du serveur, `NEXT_PHASE`
   * ne vaut plus `phase-production-build`, et tout s'applique à nouveau.
   *
   * **Ce n'est pas un affaiblissement**, et il faut pouvoir le démontrer : la
   * suite `scripts/test-env.ts` éprouve les deux sens — construction acceptée,
   * exécution toujours refusée. Sans ce second cas, la porte serait ouverte
   * pour de bon.
   */
  const enConstruction = process.env.NEXT_PHASE === "phase-production-build";
  const exigencesDeProduction = estProduction && !enConstruction;

  /**
   * **Deux exigences distinctes, et les confondre coûterait cher.**
   *
   * `exigencesDeProduction` couvre ce qu'un banc d'essai a DÉJÀ et doit garder :
   * un secret de session, un secret de tâche planifiée, un Redis. Rien de tout
   * cela ne se relâche ici — les affaiblir n'apporterait rien et ferait passer
   * des configurations réellement dangereuses.
   *
   * `exigencesDeDeploiement` couvre les deux seules choses qu'un banc ne peut
   * pas avoir : une clé d'IA facturée et un compartiment S3. Sans cette
   * distinction, servir une version BÂTIE sur le banc était impossible — et
   * c'est ce qui l'a laissé sur `next dev`, à trente-huit secondes par écran.
   */
  const exigencesDeDeploiement = exigencesDeProduction && !bancDEssai;

  const databaseUrl = requis("DATABASE_URL");

  // AUTH_SECRET : obligatoire en production (signature des sessions Auth.js).
  // En développement/test, une valeur par défaut fixe est acceptée pour ne
  // pas alourdir la configuration locale — jamais utilisée si NODE_ENV=production.
  const authSecret = exigencesDeProduction
    ? requis("AUTH_SECRET")
    : (process.env.AUTH_SECRET ?? "dev-secret-non-utilise-en-production");

  const anthropicApiKey = optionnel("ANTHROPIC_API_KEY");
  const openaiApiKey = optionnel("OPENAI_API_KEY");
  const geminiApiKey = optionnel("GEMINI_API_KEY");
  const deepgramApiKey = optionnel("DEEPGRAM_API_KEY");
  const googleApiKey = optionnel("GOOGLE_API_KEY");

  // Quel nom est reconnu, et quelle clé il exige. Cette table est la seule
  // source — les fabriques (`providers/*/fabrique.ts`) doivent en accepter
  // exactement les mêmes noms.
  const CLES_LLM: Record<string, string | undefined> = {
    anthropic: anthropicApiKey,
    openai: openaiApiKey,
    gemini: geminiApiKey,
  };
  const CLES_TRANSCRIPTION: Record<string, string | undefined> = {
    openai: openaiApiKey,
    deepgram: deepgramApiKey,
    google: googleApiKey,
  };
  const NOM_VARIABLE: Record<string, string> = {
    anthropic: "ANTHROPIC_API_KEY",
    openai: "OPENAI_API_KEY",
    gemini: "GEMINI_API_KEY",
    deepgram: "DEEPGRAM_API_KEY",
    google: "GOOGLE_API_KEY",
  };

  // **Poser une clé suffit à brancher l'IA.**
  //
  // Le patron, le 6 août 2026 : « J'ai déjà mis Anthropic et OpenAI. Les clés
  // sont mises, je ne comprends pas pourquoi l'IA n'est toujours pas branchée.
  // Elle est censée l'être. » Elle ne l'était pas : `LLM_PROVIDER` valait `dev`
  // par défaut, et il fallait le poser à la main EN PLUS des clés. Deux fois de
  // suite, c'est là qu'il s'est arrêté — et rien ne le lui disait.
  //
  // La variable explicite reste souveraine : `LLM_PROVIDER=dev` coupe l'IA sans
  // qu'il faille retirer les clés, ce dont on a besoin pour rejouer un parcours
  // sans qu'une donnée d'essai ne sorte. À défaut seulement, la présence d'une
  // clé décide. Sans clé, rien ne change — `dev`, aucun appel réseau, aucune
  // donnée qui sort : c'est l'état des tests et de la CI, et il doit le rester.
  //
  // **Ce que cela déplace, et qu'il faut avoir en tête** (`docs/RGPD.md` §3) :
  // la protection ne tient plus à une valeur par défaut, mais à l'absence de
  // clé. Une clé posée quelque part suffit à faire partir l'audio et le texte
  // dicté chez un tiers.
  //
  // Le couple naturel de ses deux clés : Anthropic rédige, OpenAI transcrit —
  // Anthropic ne prend pas d'audio.
  //
  // Le nom est ramené en minuscules : `LLM_PROVIDER=Anthropic` tombait sinon
  // dans le cas par défaut de la fabrique, c'est-à-dire en mode déterministe,
  // sans un mot. Une majuscule ne doit pas décider du produit.
  const llmProvider =
    optionnel("LLM_PROVIDER")?.toLowerCase() ?? (anthropicApiKey ? "anthropic" : openaiApiKey ? "openai" : "dev");
  const transcriptionProvider = optionnel("TRANSCRIPTION_PROVIDER")?.toLowerCase() ?? (openaiApiKey ? "openai" : "dev");

  // **Qui REGARDE les photos, à distinguer de qui rédige** (20 août 2026).
  //
  // Le repli sur `llmProvider` rend ce réglage indolore : une installation qui
  // ne dit rien se comporte exactement comme avant. Il existe pour qu'un moteur
  // spécialisé puisse remplacer le généraliste sans reconstruire le module —
  // et pour qu'on puisse couper le diagnostic sans couper la dictée.
  //
  // Ramené en minuscules pour la même raison que les deux au-dessus :
  // `VISION_PROVIDER=Anthropic` tomberait sinon dans le cas par défaut de la
  // fabrique, c'est-à-dire en mode déterministe, sans un mot.
  const visionProvider = optionnel("VISION_PROVIDER")?.toLowerCase() ?? llmProvider;

  // Trois façons de se retrouver en production avec l'IA simulée, et les trois
  // passaient sans un mot : laisser la valeur par défaut, écrire « dev »
  // explicitement, ou faire une faute de frappe dans le nom du fournisseur —
  // les fabriques retombent sur `dev` par leur `default:`. Le patron l'aurait
  // découvert en dictant sur un chantier : la transcription lui aurait rendu
  // « [Transcription simulée — … ] » au lieu de ses mots.
  //
  // Ce fichier refuse déjà le stockage local, un CRON_SECRET faible et
  // l'absence de Redis pour exactement la même raison — voir son en-tête : en
  // production, jamais de repli silencieux vers un comportement de
  // développement. L'IA simulée était le seul oubli qui passait en silence.
  if (exigencesDeDeploiement) {
    for (const [variable, valeur, cles] of [
      ["LLM_PROVIDER", llmProvider, CLES_LLM],
      ["TRANSCRIPTION_PROVIDER", transcriptionProvider, CLES_TRANSCRIPTION],
      // Sans cette ligne, `VISION_PROVIDER=dev` passerait en production alors
      // que les deux autres sont refusés — et le diagnostic végétal rendrait
      // silencieusement des observations fabriquées sur de vraies photos. Le
      // trou aurait été le même que celui du 6 août, à un module près.
      ["VISION_PROVIDER", visionProvider, CLES_LLM],
    ] as const) {
      if (valeur === "dev") {
        throw new ErreurConfiguration(
          `${variable} vaut « dev » en production : l'IA simulée répond sans appeler personne, ` +
            `et servirait de faux textes à de vrais chantiers. Choisir un fournisseur parmi ` +
            `${Object.keys(cles).join(", ")} et renseigner sa clé (voir docs/A-FAIRE.md §1).`
        );
      }
      if (!(valeur in cles)) {
        throw new ErreurConfiguration(
          `${variable}="${valeur}" n'est pas un fournisseur reconnu. Valeurs acceptées en production : ` +
            `${Object.keys(cles).join(", ")}. Sans cela l'application retomberait silencieusement sur l'IA simulée.`
        );
      }
      if (!cles[valeur]) {
        throw new ErreurConfiguration(
          `${variable}="${valeur}" exige ${NOM_VARIABLE[valeur]}, qui est absente. ` +
            `Sans clé, chaque dictée échouerait une fois l'application déployée, jamais au démarrage.`
        );
      }
    }
  }

  /**
   * **QUI ENVOIE LES E-MAILS.** Brevo est le service qu'il a choisi le
   * 14 septembre 2026 (français, serveurs en France, gratuit jusqu'à 300 par
   * jour, un expéditeur vérifié suffit sans nom de domaine).
   *
   * Même règle que l'IA : la clé posée suffit à brancher le service, et
   * `COURRIEL_PROVIDER=dev` le coupe sans retirer la clé. En `dev`, aucun
   * e-mail ne part — le code est écrit dans le journal du serveur, ce qui est
   * ce qu'il faut pour la batterie et pour un poste sans clé, et ce qu'il ne
   * faut jamais devant de vrais comptes : d'où le refus en production, plus bas.
   */
  const brevoApiKey = optionnel("BREVO_API_KEY");
  const courrielProviderBrut = optionnel("COURRIEL_PROVIDER")?.toLowerCase() ?? (brevoApiKey ? "brevo" : "dev");
  if (courrielProviderBrut !== "brevo" && courrielProviderBrut !== "dev") {
    throw new ErreurConfiguration(
      `COURRIEL_PROVIDER="${courrielProviderBrut}" n'est pas un service reconnu. Valeurs acceptées : brevo, dev.`
    );
  }
  const courrielProvider: "brevo" | "dev" = courrielProviderBrut;
  const courrielExpediteur = optionnel("COURRIEL_EXPEDITEUR");
  if (courrielProvider === "brevo" && !brevoApiKey) {
    throw new ErreurConfiguration("COURRIEL_PROVIDER=brevo exige BREVO_API_KEY, qui est absente.");
  }
  if (courrielProvider === "brevo" && !courrielExpediteur) {
    throw new ErreurConfiguration(
      "BREVO_API_KEY est posée mais COURRIEL_EXPEDITEUR ne l'est pas : Brevo refuse tout envoi sans expéditeur vérifié. " +
        "Poser l'adresse validée dans Brevo (Expéditeurs), par exemple contact@votre-domaine.fr."
    );
  }
  if (exigencesDeDeploiement && courrielProvider === "dev") {
    throw new ErreurConfiguration(
      "COURRIEL_PROVIDER vaut « dev » en production : aucun code de vérification ne partirait, et personne ne pourrait " +
        "créer un compte. Poser BREVO_API_KEY et COURRIEL_EXPEDITEUR."
    );
  }

  // Le stockage local ne doit JAMAIS être utilisé en production (fichiers
  // éphémères / non partagés entre instances) — échec explicite au démarrage.
  const stockageProviderBrut = process.env.STORAGE_PROVIDER ?? "local";
  if (exigencesDeDeploiement && stockageProviderBrut !== "s3") {
    throw new ErreurConfiguration(
      "STORAGE_PROVIDER doit valoir 's3' en production (le stockage local ne persiste pas entre instances/déploiements)."
    );
  }
  const stockageProvider: FournisseurStockage = stockageProviderBrut === "s3" ? "s3" : "local";

  /**
   * **L'ADRESSE PUBLIQUE SE DÉCLARE, ELLE NE SE DEVINE PAS** — lot de clôture,
   * 29 août 2026.
   *
   * Sans `ATLAS_URL_PUBLIQUE`, l'adresse du site se déduit de `x-forwarded-host`
   * — un en-tête que le CLIENT écrit quand le mandataire de tête ne le réécrit
   * pas, ce qui est le cas par défaut de plusieurs hébergeurs.
   *
   * Or cette adresse compose **le lien que le patron recopie et envoie à son
   * client** : `https://…/devis/<jeton>`. Une valeur forgée lui fait donc
   * transmettre, de sa propre main, un lien qui mène ailleurs — jeton compris.
   * Elle compose aussi la redirection de retour de Google.
   *
   * Le défaut sûr existe déjà côté code (l'adresse déclarée passe avant
   * l'en-tête, `adresse-publique.ts`), mais il ne sert à rien tant que personne
   * ne déclare l'adresse. **On l'exige donc au démarrage** plutôt que de laisser
   * un déploiement muet composer ses liens à partir de ce qu'on lui souffle.
   *
   * **Le banc en est dispensé** (`exigencesDeDeploiement`), et c'est nécessaire :
   * son adresse change à chaque espace de travail, personne ne peut la poser
   * d'avance, et c'est précisément le cas que `adressePublique` traite en
   * retombant sur l'en-tête.
   */
  const urlPublique = optionnel("ATLAS_URL_PUBLIQUE");
  if (exigencesDeDeploiement && !urlPublique) {
    throw new ErreurConfiguration(
      "ATLAS_URL_PUBLIQUE manquante en production.\n" +
        "Sans elle, l'adresse du site se déduit d'un en-tête que le client peut écrire, et c'est\n" +
        "cette adresse qui compose les liens de devis et de facture que le patron envoie à ses\n" +
        "clients. Poser l'adresse publique complète, par exemple https://atlas.exemple.fr"
    );
  }
  if (urlPublique && !/^https?:\/\/[^\s/]+/.test(urlPublique)) {
    throw new ErreurConfiguration(
      `ATLAS_URL_PUBLIQUE vaut « ${urlPublique} », qui n'est pas une adresse complète.\n` +
        "Il faut le protocole et l'hôte, par exemple https://atlas.exemple.fr"
    );
  }

  /**
   * **UN DÉPLOIEMENT RÉEL NE PEUT PAS SE DÉCLARER BANC D'ESSAI** (audit du
   * 23 août 2026, constat M8).
   *
   * Le profil banc relâche trois choses, et l'une d'elles est grave :
   * `src/middleware.ts` aligne alors l'hôte sur l'ORIGINE annoncée par le
   * navigateur, ce qui **désactive intégralement la protection contre le CSRF**
   * des actions serveur (Next.js compare les deux). `next.config.ts` élargit
   * dans la foulée les origines autorisées. Une seule variable mal posée sur un
   * vrai déploiement ouvrait donc toute l'application.
   *
   * ───────────────────────────────────────────────────────────────────────────
   * **POURQUOI `NODE_ENV` NE PEUT PAS ÊTRE LE CRITÈRE — et c'est tout le
   * dessin.** Le banc d'essai EST, littéralement, « production + profil banc » :
   * il sert une version bâtie, et `next start` impose `NODE_ENV=production`
   * (`.devcontainer/demarrer.sh` pose `ATLAS_PROFIL=banc` juste à côté).
   * Refuser sur cette base-là aurait éteint le banc du patron à la seconde,
   * pour une correction censée le protéger.
   *
   * **Ce qu'on cherche, c'est donc une CONTRADICTION** : un profil qui dit
   * « machine d'essai, données inventées » posé en même temps qu'un signe
   * qu'aucun banc ne peut produire. Deux signes, et le premier se déclenche
   * tout seul :
   *
   *   - `STORAGE_PROVIDER=s3` — le profil banc existe précisément parce qu'un
   *     banc n'a pas de compartiment S3. Les deux ensemble n'ont aucun sens ;
   *   - `ATLAS_DEPLOIEMENT=production` — la déclaration explicite, pour un
   *     hébergement qui n'utiliserait pas S3.
   *
   * **Aucune heuristique sur un nom de domaine** : une adresse se change, et un
   * garde-fou qui se fie à l'apparence finit par accuser à tort.
   *
   * **Volontairement PAS suspendu pendant `next build`.** Les autres refus le
   * sont — bâtir n'est pas déployer, et cela a coûté une construction
   * impossible le 9 août. Celui-ci est différent : il n'exige aucun secret, il
   * ne peut se déclencher que sur une contradiction que personne ne pose par
   * accident, et une construction faite dans cette configuration produirait
   * justement l'image dangereuse.
   */
  if (bancDEssai) {
    const signaux = [
      stockageProviderBrut === "s3" ? "STORAGE_PROVIDER=s3" : null,
      optionnel("ATLAS_DEPLOIEMENT")?.toLowerCase() === "production" ? "ATLAS_DEPLOIEMENT=production" : null,
    ].filter((s): s is string => s !== null);

    if (signaux.length > 0) {
      throw new ErreurConfiguration(
        `Configuration contradictoire : le profil BANC D'ESSAI est déclaré (ATLAS_PROFIL/ATLAS_BANC_ESSAI) ` +
          `en même temps que ${signaux.join(" et ")}. ` +
          `Le profil banc DÉSACTIVE la protection contre le CSRF des actions serveur (voir src/middleware.ts) ` +
          `et élargit les origines autorisées : il ne doit jamais servir de vrais clients. ` +
          `Retirer ATLAS_PROFIL et ATLAS_BANC_ESSAI de ce déploiement.`
      );
    }
  }

  const s3 =
    stockageProvider === "s3"
      ? {
          bucket: requis("STORAGE_S3_BUCKET"),
          region: process.env.STORAGE_S3_REGION ?? "auto",
          endpoint: process.env.STORAGE_S3_ENDPOINT,
          accessKeyId: requis("STORAGE_S3_ACCESS_KEY_ID"),
          secretAccessKey: requis("STORAGE_S3_SECRET_ACCESS_KEY"),
        }
      : undefined;

  // CRON_SECRET : obligatoire et non-trivial en production (protège le point
  // d'entrée de purge planifiée) — une valeur triviale/par défaut en
  // production serait une porte dérobée, jamais acceptée silencieusement.
  const cronSecret = process.env.CRON_SECRET;
  if (exigencesDeProduction && (!cronSecret || cronSecret.length < 16)) {
    throw new ErreurConfiguration("CRON_SECRET manquant ou trop court en production (16 caractères minimum).");
  }

  // **REDIS_URL n'est plus exigée en production** (4 décembre 2026) : le
  // limiteur de production compte dans PostgreSQL (`rate-limit/postgres.ts`,
  // migration 0214), partagé entre toutes les instances comme Redis l'était.
  // Le compteur en mémoire, lui, n'est toujours jamais choisi en production.

  /**
   * **LES ADRESSES DE FOURNISSEURS NE SE DÉTOURNENT PAS EN PRODUCTION.**
   *
   * ═════════════════════════════════════════════════════════════════════════
   * Constat de l'audit final, 29 août 2026 — et c'était le seul repli
   * permissif qui restait dans ce fichier.
   *
   * `ANTHROPIC_BASE_URL` et `OPENAI_BASE_URL` sont là pour les essais : elles
   * font parler la fabrique à un serveur local plutôt qu'au vrai fournisseur.
   * L'en-tête de ce fichier l'écrit — « surchargeables pour les essais
   * uniquement » — mais **rien ne l'imposait**. Une variable posée sur le
   * déploiement suffisait à détourner chaque appel.
   *
   * **Ce que ça coûtait, exactement.** La clé d'API part dans l'en-tête de la
   * requête, et avec elle : les dictées de chantier, les photos de tickets de
   * caisse, les croquis, les noms et les adresses des clients de l'artisan.
   * Une ligne dans un fichier d'environnement, et tout le carnet d'un
   * paysagiste s'en va chez qui l'a écrite — sans une erreur, sans une trace à
   * l'écran, et sans que rien ne ralentisse.
   *
   * C'est la faute que ce fichier existe pour empêcher : une valeur par défaut
   * sûre qu'une variable oubliée, recopiée ou hostile rend permissive.
   */
  const ADRESSES_OFFICIELLES: Record<string, string> = {
    ANTHROPIC_BASE_URL: "https://api.anthropic.com",
    OPENAI_BASE_URL: "https://api.openai.com",
  };
  if (exigencesDeProduction) {
    for (const [nom, officielle] of Object.entries(ADRESSES_OFFICIELLES)) {
      const pose = optionnel(nom);
      if (pose && pose.replace(/\/+$/, "") !== officielle) {
        throw new ErreurConfiguration(
          `${nom} détourne les appels vers « ${pose} » en production.\n` +
            "Cette variable n'existe que pour les essais : en production, la clé d'API et tout ce\n" +
            "qui est envoyé au modèle (dictées, photos, noms et adresses des clients) partiraient\n" +
            `à cette adresse. La retirer, ou la remettre à ${officielle}.`
        );
      }
    }
  }

  return {
    nodeEnv,
    databaseUrl,
    authSecret,
    llmProvider,
    transcriptionProvider,
    anthropicApiKey,
    openaiApiKey,
    geminiApiKey,
    deepgramApiKey,
    googleApiKey,
    anthropicBaseUrl: optionnel("ANTHROPIC_BASE_URL") ?? "https://api.anthropic.com",
    openaiBaseUrl: optionnel("OPENAI_BASE_URL") ?? "https://api.openai.com",
    stockageProvider,
    s3,
    // 10 par défaut : la valeur qui existait en dur, pour qu'une installation
    // qui ne dit rien ne change pas de comportement. Une valeur illisible est
    // ignorée plutôt que de rendre le pool absurde — un `max: NaN` ouvrirait
    // une connexion et une seule, sans le moindre message.
    poolMax: Math.max(1, Number(optionnel("DATABASE_POOL_MAX")) || 10),
    // Zéro par défaut, et c'est le défaut SÛR : sans déclaration, aucune
    // adresse transmise n'est crue. Une valeur illisible ou négative vaut zéro
    // plutôt que d'ouvrir une confiance que personne n'a accordée.
    proxySauts: Math.max(0, Math.trunc(Number(optionnel("ATLAS_PROXY_SAUTS")) || 0)),
    rpId: optionnel("ATLAS_RP_ID")?.trim().toLowerCase() || undefined,
    // **`optionnel()`, pas `process.env` en brut** — audit final, 29 août 2026.
    // Lue directement, une valeur blanche (`REDIS_URL=" "`) est *truthy* : hors
    // production, le magasin Redis échouait alors à chaque appel, et la
    // limitation retombait sur son secours en mémoire sans que rien ne le dise.
    googleClientId: optionnel("AUTH_GOOGLE_ID"),
    googleClientSecret: optionnel("AUTH_GOOGLE_SECRET"),
    appleClientId: optionnel("AUTH_APPLE_ID"),
    appleClientSecret: optionnel("AUTH_APPLE_SECRET"),
    redisUrl: optionnel("REDIS_URL"),
    cronSecret,
    vapid: clesVapid(),
    courrielProvider,
    brevoApiKey,
    courrielExpediteur,
    paiementCleSecrete: optionnel("ATLAS_PAIEMENT_CLE"),
    vendeurAtlas: {
      nom: optionnel("ATLAS_VENDEUR_NOM") ?? null,
      adresse: optionnel("ATLAS_VENDEUR_ADRESSE") ?? null,
      siret: optionnel("ATLAS_VENDEUR_SIRET") ?? null,
      numeroTva: optionnel("ATLAS_VENDEUR_TVA") ?? null,
      email: optionnel("ATLAS_VENDEUR_EMAIL") ?? null,
    },
    paiementSecretCrochet: optionnel("ATLAS_PAIEMENT_SECRET_CROCHET"),
    // La barre oblique finale se retire ici, une fois : ailleurs, chaque
    // appelant devrait s'en souvenir, et le premier oubli fabrique un
    // « https://…//reglages » que certains hébergeurs refusent.
    urlPublique: optionnel("ATLAS_URL_PUBLIQUE")?.replace(/\/+$/, ""),
    pennylaneFluxUrl: optionnel("ATLAS_PENNYLANE_FLUX_URL")?.replace(/\/+$/, ""),
    pennylaneJetonUrl: optionnel("ATLAS_PENNYLANE_JETON_URL"),
    pennylaneAnnuaireUrl: optionnel("ATLAS_PENNYLANE_ANNUAIRE_URL")?.replace(/\/+$/, ""),
    sentryDsn: process.env.SENTRY_DSN,
    sentryEnvironment: process.env.SENTRY_ENVIRONMENT ?? nodeEnv,
    releaseVersion: process.env.RELEASE_VERSION,
    versionAffichee: process.env.ATLAS_VERSION ?? process.env.RELEASE_VERSION,
    logLevel: process.env.LOG_LEVEL ?? (estProduction ? "info" : "debug"),
    bancDEssai,
    visionProvider,
    visionModele: optionnel("VISION_MODELE"),
    photosDiagnosticRetentionJours: optionnel("PHOTOS_DIAGNOSTIC_RETENTION_JOURS"),
    photosDiagnosticRetentionJoursChantier: optionnel("PHOTOS_DIAGNOSTIC_RETENTION_JOURS_CHANTIER"),
  };
}

let instance: Env | null = null;

// Lazy + mémoïsé : validé au premier accès (démarrage du premier
// Server Action/route), jamais silencieusement recalculé avec des valeurs
// différentes en cours de vie du process.
export function getEnv(): Env {
  if (!instance) instance = construireEnv();
  return instance;
}

// Réservé aux tests : force une reconstruction (chaque test contrôle son
// propre process.env, sans fuite d'état entre cas de test).
export function _reinitialiserEnvPourTests(): void {
  instance = null;
}
