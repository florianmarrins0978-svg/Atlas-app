import { randomUUID } from "node:crypto";
import { and, eq, exists, gt, isNotNull, sql } from "drizzle-orm";
import type { AttestationLue } from "@/lib/attestation-lue";
import type { CeQueLOnFacture } from "@/lib/cadre-de-facturation";
import { db, type DbOrTx } from "../db/client";
import { LectureSeuleError, withEntreprise } from "../db/with-entreprise";
import { demanderAuRegistre, type VerdictDuRegistre } from "../registre-entreprises";
import { abonnements, entreprises, entrepriseCompteurs, facturesAtlasEnAttente, users, membresEntreprise } from "../db/schema";
import { lireChaqueEntreprise } from "../db/chaque-entreprise";
import { siretBienForme, sirenDeLEssai } from "@/lib/siren";
import { prendreLEssaiDuSiren } from "./essais-par-siren";
import { essaiDuPrestataireEnCours } from "@/lib/essai-avec-carte";
import { arreterLEssai } from "../paiement/stripe";
import type { Ctx } from "./context";
import { remettreLeModeleDans } from "./prestations-entretien";
import { suivreLeRegime } from "./pieces-sans-tva";
import { normaliserConditions, type ConditionsLues } from "@/lib/conditions-documents";
import { TEXTE_ORIGINE_CONDITIONS_GENERALES } from "@/lib/conditions-generales";
import {
  refusDuMessage,
  GENRES,
  MESSAGES_PAR_DEFAUT,
  type GenreDocument,
} from "@/lib/message-client";
import { couleurNettoyee, type Allure } from "@/lib/allure-documents";
import { FORMATS_NUMERO } from "@/lib/numero-documents";
import type { CleCouleur } from "@/lib/couleurs-planning";
import { MAX_EQUIPES, MAX_SALARIES } from "@/lib/equipes";
import { capitalEnBase } from "@/lib/mentions-legales";
import { moisFinValide } from "@/lib/exercice";
import { metierEnBase, REFUS_METIER } from "@/lib/metiers";
import { lireObjet } from "../storage";
import type { AttestationDocument, LogoDocument } from "../pdf/document-commun";
import type { PlacesDuPapier } from "@/lib/places-du-papier";
import type { DocumentHabille, ReglagesDuPapier } from "@/lib/reglages-du-papier";
import type { FormeEnCases } from "@/lib/tableau-en-cases";
import { reglagesValides } from "./allures-documents";
import { logger } from "../logger";
import { exigerPreuveRecente } from "../preuve-recente";
import { GESTES_SENSIBLES } from "@/lib/preuve-recente";
import { CLES_COMPTA, intitulesApres, lireIntitules, lireNumerosChoisis, numeroDuCompte, numerosApres, situationDe, type CleCompta, type ComptesDeLEntreprise } from "@/lib/categories-comptables";
import { direQueLeRegistreLaBloque, emettreLesFacturesEnAttente } from "./factures-atlas";
import { patronsDans } from "./membres-entreprise";

/**
 * Où chaque message s'écrit en base — une seule table de correspondance.
 *
 * Écrite ici plutôt que dans `src/lib/` : c'est un fait de la BASE, pas une
 * règle métier. La bibliothèque du message ne doit rien savoir des colonnes.
 */
const COLONNE_DU_MESSAGE: Record<GenreDocument, string> = {
  devis: "messageClient",
  facture: "messageClientFacture",
  passage: "messageClientPassage",
};

// Cas particulier : à la création, l'entreprise n'existe pas encore, donc
// withEntreprise() (qui exige une adhésion préexistante) ne peut pas s'appliquer.
// Cette fonction gère elle-même sa transaction ; l'entreprise naît sous son
// propre contexte (`poserLEntrepriseNeuve`).
export async function creerEntreprise(
  data: { nom: string; siret?: string; adresse?: string; telephone?: string; email?: string; iban?: string },
  utilisateur: { id?: string; email?: string; nom?: string }
) {
  return db.transaction(async (tx) => {
    let utilisateurId = utilisateur.id;
    if (!utilisateurId) {
      if (!utilisateur.email) throw new Error("email requis pour créer un nouvel utilisateur");
      // **`returning()` NU RAMENAIT LA LIGNE ENTIÈRE**, condensat compris — et
      // `RETURNING` exige le droit de lire les colonnes rendues. Depuis M9, le
      // rôle applicatif ne l'a plus sur `password_hash` : sans cette liste
      // explicite, créer une entreprise échouerait. On ne demande que ce qu'on
      // utilise, ce qui est de toute façon la règle.
      const [u] = await tx
        .insert(users)
        .values({ email: utilisateur.email, nom: utilisateur.nom })
        .returning({ id: users.id });
      utilisateurId = u.id;
    }

    const entreprise = await poserLEntrepriseNeuve(tx, data, utilisateurId);

    return { entreprise, utilisateurId };
  });
}

/**
 * UNE ENTREPRISE NEUVE, ET CE QU'ELLE DOIT AVOIR POUR TRAVAILLER, quel que soit
 * le chemin qui la crée : sa ligne, son propriétaire, son compteur de numéros,
 * son modèle de fiche d'entretien.
 *
 * **Une seule fonction, et c'est la correction du 19 novembre 2026.** Les
 * chemins qui créent une entreprise (`creerEntreprise` ci-dessus, pour les
 * suites ; `creerSonCompte`, la porte d'inscription ; le jeu de démonstration,
 * `seed.ts`) recopiaient chacun cette mise en place, et la porte avait oublié le
 * compteur : tout artisan inscrit tombait sur son premier devis, et sur sa
 * première facture, qui prennent leur numéro dans ce compteur. Ce que l'un
 * oubliait, personne ne le voyait, puisque les suites passaient par l'autre.
 *
 * **L'entreprise naît sous son propre contexte** (le verrou de
 * `entreprises`, migration 0271, `ARCHITECTURE.md` §779) : son identifiant est
 * tiré ici, le contexte posé, PUIS la ligne écrite. La RLS de `entreprises`
 * allumée, sa politique refuse une ligne dont l'identifiant n'est pas celui du
 * contexte ; `membres_entreprise` et `entreprise_compteurs` sont déjà sous
 * FORCE RLS. Le contexte reste posé pour le reste de la transaction.
 */
export async function poserLEntrepriseNeuve(
  tx: DbOrTx,
  valeurs: Omit<typeof entreprises.$inferInsert, "id">,
  utilisateurId: string
): Promise<typeof entreprises.$inferSelect> {
  const entrepriseId = randomUUID();
  await tx.execute(sql`SELECT set_config('app.entreprise_id', ${entrepriseId}, true)`);
  const [entreprise] = await tx.insert(entreprises).values({ ...valeurs, id: entrepriseId }).returning();
  await tx.insert(membresEntreprise).values({ entrepriseId, utilisateurId, role: "proprietaire" });
  // ON CONFLICT DO NOTHING : rappelée sur la même entreprise, elle ne double rien.
  await tx.insert(entrepriseCompteurs).values({ entrepriseId }).onConflictDoNothing();
  // **Le modèle de fiche d'entretien est là d'office** — sa demande du
  // 29 septembre 2026 : *« mon modèle doit déjà être là par défaut, et ils la
  // modifieront s'ils le souhaitent »*. La même écriture que le bouton
  // « Remettre le modèle Atlas », sur une fiche vide.
  await remettreLeModeleDans(tx, entrepriseId);
  return entreprise;
}

/** L'entreprise active, telle que ses écrans de réglages la lisent. */
/**
 * Un SIRET qui ne peut pas exister (la clé de Luhn, `siretBienForme`) ne
 * s'écrit pas : sa question du 23 novembre 2026, la triche par un numéro au
 * hasard. Levée ici, rendue en valeur par les actions qui écrivent l'identité.
 */
export class SiretMalFormeError extends Error {
  constructor() {
    super("Ce SIRET n'existe pas. Vérifiez les 14 chiffres.");
    this.name = "SiretMalFormeError";
  }
}

/**
 * Un métier que la liste ne connaît pas (`metierEnBase`) ne s'écrit pas : seul
 * un écran resté ouvert sur une version d'avant, ou une demande forgée, peut
 * l'envoyer. Levée ici, rendue en valeur par l'action de Mon entreprise.
 */
export class MetierInconnuError extends Error {
  constructor() {
    super(REFUS_METIER);
    this.name = "MetierInconnuError";
  }
}

export async function getEntreprise(ctx: Ctx) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => lireLEntreprise(tx, ctx.entrepriseId));
}

/** L'entreprise, dans une transaction dont l'entreprise est DÉJÀ posée. */
export async function lireLEntreprise(tx: DbOrTx, id: string) {
  const [e] = await tx.select().from(entreprises).where(eq(entreprises.id, id)).limit(1);
  return e ?? null;
}

/**
 * Son réglage « Votre TVA », dans une transaction dont l'entreprise est DÉJÀ
 * posée : la seule lecture du régime de ce qui en décide (un prix d'achat, un
 * contrat qui naît, la sous-traitance refusée en franchise, un achat
 * autoliquidé, le compte de la franchise). **Introuvable, l'entreprise ne se
 * lit pas « assujettie »** : chacune de ces lectures la supposait telle, et
 * aurait chiffré, ou refusé, au mauvais régime sans le dire (revue du
 * 28 décembre 2026). Sous `withEntreprise`, la sienne se voit toujours : son
 * absence est une panne, qui se journalise avant de lever (`HANDOVER.md`, 0 ter).
 */
export async function regimeDuCompte(tx: DbOrTx, entrepriseId: string): Promise<"assujettie" | "franchise"> {
  const [e] = await tx.select({ regimeTva: entreprises.regimeTva }).from(entreprises).where(eq(entreprises.id, entrepriseId)).limit(1);
  if (!e) {
    logger.error("Entreprise introuvable : son régime de TVA ne se lit pas", { entrepriseId });
    throw new Error("Son entreprise est introuvable : son régime de TVA ne se lit pas.");
  }
  return e.regimeTva;
}

/**
 * Met à jour les réglages de l'entreprise.
 *
 * Le nombre d'équipes est borné ici en plus de la contrainte de base (migration
 * 0019) : zéro équipe rendrait tout jour indisponible et le patron ne pourrait
 * plus rien envoyer, sans qu'aucun écran ne lui dise pourquoi.
 */
/**
 * Met à jour l'identité de l'entreprise.
 *
 * Les coordonnées (adresse, SIRET, téléphone, e-mail, IBAN) se saisissent
 * depuis l'en-tête du devis : c'est là que le patron les voit imprimées, donc
 * là qu'il remarque qu'elles manquent. Sans IBAN, son client reçoit un devis
 * qu'il ne peut pas payer — et jusqu'ici aucun écran ne les demandait.
 */
export async function mettreAJourEntreprise(
  ctx: Ctx,
  data: {
    nom?: string;
    nombreEquipes?: number;
    nombreSalaries?: number;
    periodiciteTva?: "mensuelle" | "trimestrielle";
    /** Le mois où finit l'exercice (migration 0205, `src/lib/exercice.ts`). */
    moisFinExercice?: number;
    adresse?: string | null;
    siret?: string | null;
    numeroRm?: string | null;
    telephone?: string | null;
    email?: string | null;
    iban?: string | null;
    formeJuridique?: string | null;
    /** Son métier (migration 0270) : un nom de la liste ; vide, rien de choisi. */
    metier?: string | null;
    regimeTva?: "assujettie" | "franchise";
    numeroTva?: string | null;
    titulaireCompte?: string | null;
    /**
     * Ce que le patron exige en fin de chantier — sa décision du 8 septembre
     * 2026, *« ça sera au patron de décider »* (migration 0080).
     *
     * `retourPhotoExigee` n'a de sens que si `retourDemande` est vrai ; c'est
     * l'action qui tient cette dépendance, pas cette signature — un appel qui
     * poserait la seconde sans la première laisserait `ceQuiManque` sans rien
     * à refuser.
     */
    retourDemande?: boolean;
    retourPhotoExigee?: boolean;
    /**
     * Le capital social et le RCS (migration 0072) — n'ont de sens que pour
     * une société (`formeADuCapital`), jamais pour une EI ou une
     * micro-entreprise. Voir `src/lib/mentions-legales.ts`.
     */
    capitalSocial?: string | null;
    villeRcs?: string | null;
    /**
     * La décennale et le médiateur (migration 0094) — saisis une fois, comme le
     * SIRET. Ils remplissent les articles 9 et 11 des conditions générales et
     * s'impriment en bas des documents (`src/lib/mentions-obligatoires.ts`).
     */
    assureurDecennale?: string | null;
    /** Ses coordonnées (loi 96-603, art. 22-2), migration 0121. */
    adresseAssureurDecennale?: string | null;
    contratDecennale?: string | null;
    couvertureDecennale?: string | null;
    /**
     * L'attestation déposée (C. ass. L243-2), migration 0121 : la clé et le
     * format. `null` la retire des pièces SUIVANTES ; le fichier, lui, reste,
     * parce que les pièces déjà parties le citent.
     */
    attestationDecennale?: { cle: string; mime: string; lue?: AttestationLue | null } | null;
    mediateurNom?: string | null;
    mediateurCoordonnees?: string | null;
    /** Où — ou si — les trois mentions s'impriment. Par défaut « aucune ». */
    mentionsLegalesPosition?: "sous_nom" | "bas";
    /**
     * Les conditions imprimées sur le devis (migration 0040).
     *
     * **Toutes passent par `normaliserConditions`**, jamais crues sur parole :
     * une adresse d'action se tape, et un acompte de 4 000 % s'imprimerait sur
     * un document que le client garde. La base porte les mêmes bornes, ceinture
     * et bretelles (`src/lib/conditions-documents.ts`).
     */
    conditions?: ConditionsLues;
    /**
     * SES messages au client — un par document (migrations 0062 puis 0075).
     *
     * **`null` REMET celui d'Atlas**, une chaîne vide aussi : c'est ainsi qu'il
     * revient au message d'origine sans avoir à le retaper de mémoire.
     *
     * **Un genre absent n'est pas touché.** L'écran n'envoie que ce qu'il a
     * modifié : recevoir « les trois ou rien » ferait effacer deux messages
     * pour en corriger un, depuis un écran resté ouvert.
     */
    messages?: Partial<Record<GenreDocument, string | null>>;
    /**
     * Le format de ses numéros (migration 0066).
     *
     * **Rien n'est cru sur parole** : une clef inconnue est ignorée, et le
     * réglage reste celui d'avant. Écrire n'importe quoi ici ferait des numéros
     * que personne n'a choisis sur des documents qui engagent — et un numéro
     * parti chez un client ne se réécrit pas.
     */
    formatNumero?: string | null;
    /**
     * Les couleurs du planning (migration 0113). **Un état absent n'est pas
     * touché** ; `null` le rend à la couleur de l'apparence. Une valeur qui
     * n'est pas une couleur ne rentre pas (`couleurNettoyee`).
     */
    couleursPlanning?: Partial<Record<CleCouleur, string | null>>;
  }
) {
  const { ligne, essaiAArreter } = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    /**
     * **L'IBAN et son titulaire ne changent pas sans une identité récente**, et
     * la garde vit ICI, là où la colonne s'écrit (audit du 25 octobre 2026, R1).
     * Elle vivait dans l'action de Réglages : le champ IBAN de l'écran du devis
     * écrivait la même colonne sans rien demander, et le rôle commercial y a
     * accès. Une garde posée sur une porte est contournée par la suivante.
     *
     * **Comparé à ce qui est en base, jamais à ce que l'écran renvoie** : un
     * écran qui réenvoie tous ses champs ferait sinon réclamer un mot de passe
     * pour une virgule dans l'adresse, et la garde apprendrait à être ignorée.
     * Même normalisation que l'écriture (`trim()` puis `|| null`). Lu dans la
     * transaction de l'écriture : rien ne change entre la question et le geste.
     */
    if (data.iban !== undefined || data.titulaireCompte !== undefined) {
      const [ligne] = await tx
        .select({ iban: entreprises.iban, titulaireCompte: entreprises.titulaireCompte })
        .from(entreprises)
        .where(eq(entreprises.id, ctx.entrepriseId))
        .limit(1);
      const normaliser = (v: string | null | undefined) => v?.trim() || null;
      const change =
        (data.iban !== undefined && normaliser(data.iban) !== normaliser(ligne?.iban)) ||
        (data.titulaireCompte !== undefined && normaliser(data.titulaireCompte) !== normaliser(ligne?.titulaireCompte));
      if (change) await exigerPreuveRecente(ctx, GESTES_SENSIBLES.coordonneesBancaires);
    }

    const valeurs: Record<string, unknown> & { updatedAt: Date } = { updatedAt: new Date() };
    if (data.nom !== undefined) valeurs.nom = data.nom;
    for (const champ of [
      "adresse", "siret", "numeroRm", "telephone", "email", "iban",
      "formeJuridique", "numeroTva", "titulaireCompte", "villeRcs",
      "assureurDecennale", "adresseAssureurDecennale", "contratDecennale", "couvertureDecennale",
      "mediateurNom", "mediateurCoordonnees",
    ] as const) {
      // Une chaîne vide vaut « effacé », pas « inchangé » : le patron doit
      // pouvoir retirer un SIRET saisi de travers.
      if (data[champ] !== undefined) valeurs[champ] = data[champ]?.trim() || null;
    }
    // **Le métier se vérifie avant de s'écrire, comme à la porte** : la même
    // fonction (`metierEnBase`), au plus près de la colonne.
    if (data.metier !== undefined) {
      const metier = metierEnBase(data.metier);
      if (metier === undefined) throw new MetierInconnuError();
      valeurs.metier = metier;
    }
    // **Le capital n'est pas un texte : un « 1 500 € » saisi de travers ne
    // s'écrit pas en base**, sans quoi il romprait le calcul des mentions
    // légales (`enEuros` sur du texte). Une saisie qu'on ne comprend pas
    // laisse le capital tel qu'il était plutôt que d'écrire n'importe quoi —
    // même règle que la périodicité de TVA plus bas.
    if (data.capitalSocial !== undefined) {
      const lu = capitalEnBase(data.capitalSocial);
      if (lu !== undefined) valeurs.capitalSocial = lu;
    }
    if (data.conditions !== undefined) {
      // **Seules les clefs DITES s'écrivent** (`normaliserConditions`, 14
      // septembre 2026) : un geste qui ne règle que l'acompte ne remet plus
      // les six autres réglages — et ne vide plus ses conditions générales.
      const c = normaliserConditions(data.conditions);
      if (c.validiteJours !== undefined) valeurs.validiteDevisJours = c.validiteJours;
      if (c.acomptePourcent !== undefined) valeurs.acomptePourcent = c.acomptePourcent;
      if (c.delaiPaiementJours !== undefined) valeurs.delaiPaiementJours = c.delaiPaiementJours;
      if (c.moyensPaiement !== undefined) valeurs.moyensPaiement = c.moyensPaiement;
      if (c.rappelerPenalites !== undefined) valeurs.rappelerPenalitesDevis = c.rappelerPenalites;
      if (c.textePied !== undefined) valeurs.textePiedDocuments = c.textePied;
      // **Le texte d'origine retapé à l'identique reste « celui d'Atlas »**,
      // comme les messages plus bas : rangé en copie, il ne suivait plus les
      // corrections du texte d'origine, et quatre clauses contraires au droit
      // du particulier seraient restées sur ses devis (check-up du 4 octobre
      // 2026, migration 0120).
      if (c.conditionsGenerales !== undefined) {
        valeurs.conditionsGenerales =
          c.conditionsGenerales === TEXTE_ORIGINE_CONDITIONS_GENERALES ? null : c.conditionsGenerales;
      }
    }

    // **Le message est REFUSÉ ici aussi, pas seulement à l'écran.** La même
    // fonction sert les deux (`refusDuMessage`) : une action serveur qui
    // accepterait ce que l'écran refuse laisserait passer un message sans lien
    // — par une adresse tapée à la main, ou par un écran resté ouvert depuis
    // une version d'avant. Un refus se garde au plus près de la base.
    // **TROIS MESSAGES DEPUIS LE 7 SEPTEMBRE 2026 (migration 0075), et la règle
    // est la même pour les trois.** Une boucle plutôt que trois blocs recopiés :
    // le jour où le refus changera, il changerait dans deux d'entre eux.
    for (const genre of GENRES) {
      const saisi = data.messages?.[genre];
      if (saisi === undefined) continue;
      const colonne = COLONNE_DU_MESSAGE[genre];
      const texte = saisi?.trim() ?? "";
      // Vide = il revient au message d'Atlas. Ce n'est pas un refus : c'est le
      // seul moyen de retrouver l'original sans le retaper de mémoire.
      // **Le texte d'Atlas retapé à l'identique reste « celui d'Atlas ».** Sans
      // cette ligne, un aller-retour par « Remettre celui d'Atlas » figerait
      // l'entreprise sur la version du jour : une correction ultérieure ne
      // l'atteindrait plus, et personne ne s'en apercevrait.
      if (texte === "" || texte === MESSAGES_PAR_DEFAUT[genre].trim()) valeurs[colonne] = null;
      else if (refusDuMessage(texte, genre) === null) valeurs[colonne] = texte;
      // Sinon : on n'écrit rien. Le réglage reste celui d'avant, et l'écran a
      // déjà dit pourquoi — lever ici rendrait un identifiant opaque au patron.
    }

    if (data.couleursPlanning !== undefined) {
      const colonnes: Record<CleCouleur, string> = {
        libre: "planningRien",
        dispo: "planningIncomplet",
        plein: "planningComplet",
        dela: "planningAuDela",
        ferie: "planningFerie",
      };
      for (const [etat, couleur] of Object.entries(data.couleursPlanning) as [CleCouleur, string | null][]) {
        if (couleur === null) valeurs[colonnes[etat]] = null;
        else {
          const propre = couleurNettoyee(couleur);
          if (propre) valeurs[colonnes[etat]] = propre;
        }
      }
    }

    if (data.formatNumero !== undefined) {
      // `null` remet le format par défaut ; une clef inconnue ne rentre pas.
      if (data.formatNumero === null) valeurs.formatNumero = null;
      else if (FORMATS_NUMERO.some((f) => f.clef === data.formatNumero)) {
        valeurs.formatNumero = data.formatNumero;
      }
    }

    if (data.attestationDecennale !== undefined) {
      valeurs.attestationDecennaleCle = data.attestationDecennale?.cle ?? null;
      valeurs.attestationDecennaleMime = data.attestationDecennale?.mime ?? null;
      // La lecture suit SON fichier : un dépôt neuf ou un retrait efface celle
      // du fichier d'avant, qui ne dirait rien du nouveau (migration 0124).
      valeurs.attestationDecennaleLue = data.attestationDecennale?.lue ?? null;
    }

    // Le régime n'est PAS traité comme les autres : il n'a pas de « vide ». Une
    // entreprise est assujettie ou en franchise, jamais ni l'un ni l'autre — et
    // la base le refuserait (contrainte `entreprises_regime_tva_ck`).
    if (data.regimeTva !== undefined) valeurs.regimeTva = data.regimeTva;
    if (data.mentionsLegalesPosition !== undefined) {
      valeurs.mentionsLegalesPosition = data.mentionsLegalesPosition;
    }
    // **La fin de chantier n'était jamais écrite** (vu le 26 octobre 2026) : la
    // signature la recevait depuis la migration 0080, mais aucune ligne ne la
    // recopiait ici, et l'interrupteur revenait éteint au rechargement.
    if (data.retourDemande !== undefined) valeurs.retourDemande = data.retourDemande;
    if (data.retourPhotoExigee !== undefined) valeurs.retourPhotoExigee = data.retourPhotoExigee;
    if (data.nombreEquipes !== undefined) {
      valeurs.nombreEquipes = Math.min(MAX_EQUIPES, Math.max(1, Math.trunc(data.nombreEquipes)));
    }
    // **Le plancher est ZÉRO ici, et un pour les équipes** : un artisan seul n'a
    // aucun salarié, alors qu'il mène toujours au moins un chantier à la fois.
    // Aligner les deux bornes lui ferait apparaître une case « Salarié 1 » à
    // cocher sur chaque demi-journée, pour se nommer lui-même.
    if (data.nombreSalaries !== undefined) {
      valeurs.nombreSalaries = Math.min(MAX_SALARIES, Math.max(0, Math.trunc(data.nombreSalaries)));
    }
    // **Une valeur inattendue est ignorée, jamais écrite.** La base porte déjà
    // un `CHECK`, mais il lèverait une exception — et le message d'une exception
    // levée par une action serveur n'atteint jamais l'écran du patron
    // (`AGENTS.md`). Le refus se fait donc ici, en silence et sans casse : la
    // périodicité reste celle d'avant, et le réglage n'a simplement pas bougé.
    // Un mois hors de 1 à 12 ne s'écrit pas : la base le refuserait de toute
    // façon (`entreprises_mois_fin_exercice_valide`), et l'action l'a déjà dit.
    if (data.moisFinExercice !== undefined) {
      const m = moisFinValide(data.moisFinExercice);
      if (m !== null) valeurs.moisFinExercice = m;
    }
    if (data.periodiciteTva === "mensuelle" || data.periodiciteTva === "trimestrielle") {
      valeurs.periodiciteTva = data.periodiciteTva;
    }
    // **Le SIRET se vérifie avant de s'écrire, ici et pas dans chaque écran** :
    // Réglages et l'en-tête du devis passent tous deux par cette fonction.
    // **Seulement quand il CHANGE** : un artisan inscrit avant le 23 novembre
    // 2026 avec un chiffre de travers enregistre toute sa fiche d'un coup, et
    // il ne doit pas se voir refuser son téléphone pour un SIRET qu'il n'a pas
    // touché. Le numéro inchangé ne reprend pas non plus l'essai de son SIREN.
    // Comparé en chiffres seuls : « 123 456 782 00010 » et « 12345678200010 »
    // sont le même numéro.
    let siretTape: string | null = null;
    if (typeof valeurs.siret === "string") {
      const [avant] = await tx
        .select({ siret: entreprises.siret })
        .from(entreprises)
        .where(eq(entreprises.id, ctx.entrepriseId))
        .limit(1);
      const chiffres = (v: string | null | undefined) => (v ?? "").replace(/\D/g, "");
      if (chiffres(valeurs.siret) !== chiffres(avant?.siret)) siretTape = valeurs.siret;
    }
    if (siretTape !== null && !siretBienForme(siretTape)) throw new SiretMalFormeError();
    // Un SIRET neuf attend le registre (migration 0196) ; effacé, il n'y a plus
    // rien à confirmer (« Votre SIRET » manque alors, à sa place).
    if (siretTape !== null) valeurs.siretAConfirmer = true;
    else if (data.siret !== undefined && valeurs.siret === null) valeurs.siretAConfirmer = false;
    // **Le régime change : ce qui n'est pas parti le suit**, dans la même
    // transaction (6 décembre 2026, `suivreLeRegime`). Sans cela, choisir la
    // franchise laissait ses factures en préparation à 20 %, et une TVA écrite
    // sur une facture est due, même en franchise.
    const regimeAvant = data.regimeTva !== undefined ? await regimeDuCompte(tx, ctx.entrepriseId) : undefined;
    const [e] = await tx
      .update(entreprises)
      .set(valeurs)
      .where(eq(entreprises.id, ctx.entrepriseId))
      .returning();
    if (data.regimeTva !== undefined) {
      await suivreLeRegime(tx, ctx.entrepriseId, regimeAvant, data.regimeTva);
    }
    // **Un essai par entreprise, reconnue à son SIREN** (migration 0195, sa
    // décision du 23 novembre 2026). Le SIRET tapé plus tard, dans Réglages ou
    // sur un devis, ferme le chemin de « Passer » à la création : si une AUTRE
    // entreprise a déjà eu l'essai de ce SIREN, l'essai en cours s'arrête là.
    // Un abonnement payé n'est pas touché : seul un essai encore ouvert l'est,
    // sans carte (statut « essai ») ou chez le prestataire, la carte posée
    // (statut « actif » avec une fin d'essai devant nous). Le second manquait :
    // taper le SIRET après la carte rouvrait un essai à un SIREN qui l'avait eu.
    const siren = sirenDeLEssai(siretTape);
    let essaiAArreter: string | null = null;
    if (siren !== null && !(await prendreLEssaiDuSiren(tx, siren, ctx.entrepriseId))) {
      const maintenant = new Date();
      await tx
        .update(abonnements)
        .set({ periodeFin: maintenant, essaiDejaPris: true })
        .where(
          and(
            eq(abonnements.entrepriseId, ctx.entrepriseId),
            eq(abonnements.statut, "essai"),
            gt(abonnements.periodeFin, maintenant)
          )
        );
      const [abonnement] = await tx
        .select({
          statut: abonnements.statut,
          abonnementPrestataire: abonnements.abonnementPrestataire,
          essaiJusquAu: abonnements.essaiJusquAu,
        })
        .from(abonnements)
        .where(eq(abonnements.entrepriseId, ctx.entrepriseId))
        .limit(1);
      if (abonnement && essaiDuPrestataireEnCours(abonnement, maintenant)) {
        await tx
          .update(abonnements)
          .set({ essaiDejaPris: true })
          .where(eq(abonnements.entrepriseId, ctx.entrepriseId));
        essaiAArreter = abonnement.abonnementPrestataire;
      }
    }
    return { ligne: e ?? null, essaiAArreter };
  });

  // **Le prestataire s'appelle APRÈS la transaction** : un appel réseau ne tient
  // pas une transaction ouverte, et le SIRET, lui, est déjà écrit. Le crochet
  // rapportera ensuite la fin d'essai réelle (`essaiJusquAu`), depuis l'objet
  // du prestataire. Un échec se dit au journal : l'essai courrait encore chez
  // lui, et c'est à reprendre à la main.
  if (essaiAArreter) {
    const r = await arreterLEssai({ abonnementPrestataire: essaiAArreter });
    if (!r.ok) {
      logger.error("Essai du prestataire non arrêté pour un SIREN déjà essayé", {
        entrepriseId: ctx.entrepriseId,
        erreur: r.erreur,
      });
    }
  }
  // **La facture Cause qui attendait son SIRET ou son adresse part ici**, et
  // par toutes les portes qui les écrivent (Mon entreprise, l'en-tête du
  // devis) : après la transaction, qui doit être écrite pour qu'elle les lise.
  // Un SIRET neuf la fait encore attendre le registre : elle part alors à sa
  // confirmation (`reconfirmerLeSiret`).
  if (data.siret !== undefined || data.adresse !== undefined) await emettreLesFacturesEnAttente(ctx.entrepriseId);
  return ligne;
}

/**
 * Ce que ce document porte quand il part : son allure (`null` : comme
 * aujourd'hui), ses logos lus, leurs places, l'image de son fond.
 *
 * **Le devis et la facture ont chacun la leur** (migration 0253) : l'appelant
 * dit lequel il compose. Un brouillon qui attend « Valider » ne se lit jamais
 * ici.
 *
 * **Elle se lit sur la TRANSACTION en cours**, pas par une seconde connexion :
 * les PDF se composent à l'intérieur d'un `withEntreprise`.
 */
export async function allureDesDocuments(
  tx: { select: typeof db.select },
  entrepriseId: string,
  document: DocumentHabille
): Promise<{
  allure: Allure | null;
  logo: LogoDocument | null;
  places: PlacesDuPapier | null;
  autresLogos: { id: string; logo: LogoDocument | null }[];
  imageDuFond: LogoDocument | null;
  /** Le tableau en cases qu'il a validé (migration 0277), celui du devis pour la facture qui le suit (`formeImprimee`). */
  forme: FormeEnCases | null;
}> {
  return habillageDesReglages(await reglagesValides(tx, entrepriseId, document));
}

/**
 * L'habillage que des réglages donnent au papier, images lues : ceux qui
 * partent (`allureDesDocuments`), ou ceux qu'il règle, brouillon compris, pour
 * la page de « Votre tableau ».
 */
export async function habillageDesReglages({ allure, logos, places, fond, forme }: ReglagesDuPapier): Promise<
  Awaited<ReturnType<typeof allureDesDocuments>>
> {
  // Ses logos en plus aussi : le document ne pose que ceux que les places
  // allument, et chacun illisible part sans lui, comme le sien.
  const sien = logos.find((l) => l.id === null);
  const autresLogos = [];
  for (const l of logos) {
    if (l.id !== null) autresLogos.push({ id: l.id, logo: await logoLu(l.cle, l.mime, "Logo ajouté") });
  }
  return {
    allure,
    logo: await logoLu(sien?.cle ?? null, sien?.mime ?? null),
    places,
    autresLogos,
    // L'image propre du fond (migration 0227) : illisible, le fond part sans
    // elle, et le journal le dit, comme pour un logo.
    imageDuFond: await logoLu(fond?.cle ?? null, fond?.mime ?? null, "Image du fond de page"),
    forme,
  };
}

/**
 * Le logo lu dans le stockage — ou `null`, quoi qu'il arrive.
 *
 * **Un logo introuvable ne doit PAS empêcher le devis de sortir.** Le
 * compartiment peut avoir été vidé, la clef écrite par une autre instance : le
 * document part alors sans logo, ce qui est très largement préférable à un
 * client qui n'a pas de devis du tout. Mais l'incident se journalise — sans
 * quoi personne ne saurait jamais pourquoi le logo a disparu de ses documents
 * (`AGENTS.md` : un défaut muet se rend d'abord bavard).
 */
/**
 * Le format de numéro de l'entreprise — ou `null` si elle n'a rien réglé.
 *
 * **Lue sur la TRANSACTION en cours**, comme l'allure : les numéros
 * s'attribuent à l'intérieur d'un `withEntreprise`, et rouvrir un contexte
 * d'isolation dans un autre est le genre de chose qui marche jusqu'au jour où
 * elle ne marche plus.
 */
export async function formatNumeroDe(
  tx: { select: typeof db.select },
  entrepriseId: string
): Promise<string | null> {
  const [e] = await tx
    .select({ format: entreprises.formatNumero })
    .from(entreprises)
    .where(eq(entreprises.id, entrepriseId))
    .limit(1);
  return e?.format ?? null;
}

/**
 * L'attestation figée sur une pièce, lue pour être jointe à son PDF.
 *
 * **Une attestation illisible ARRÊTE la pièce, à l'inverse du logo.** Un devis
 * sans logo reste en règle ; un devis sans l'attestation qu'il annonce part
 * sans une pièce que la loi exige (C. ass. L243-2), et personne ne le verrait.
 * Le défaut se dit donc, et se journalise, au lieu de se taire.
 */
export async function attestationLue(
  cle: string | null,
  mime: string | null
): Promise<AttestationDocument | null> {
  if (!cle || !mime) return null;
  try {
    return { octets: await lireObjet(cle), mime };
  } catch (err) {
    logger.error("Attestation décennale illisible : la pièce n'est pas composée", {
      cle,
      erreur: err instanceof Error ? err.message : String(err),
    });
    throw new Error("Votre attestation d'assurance est illisible. Déposez-la de nouveau dans Mon entreprise.");
  }
}

/**
 * Un logo lu dans le stockage, ou `null` : le document sort quand même, sans
 * lui (`imageDuLogo`). Le sien, et celui des services à la personne
 * (`papierServicesALaPersonne`) : `quoi` dit lequel au journal.
 */
export async function logoLu(
  storageKey: string | null,
  mime: string | null,
  quoi = "Logo de l'entreprise"
): Promise<LogoDocument | null> {
  if (!storageKey || !mime) return null;
  try {
    return { octets: await lireObjet(storageKey), mime };
  } catch (err) {
    logger.error(`${quoi} illisible, document composé sans lui`, {
      storageKey,
      erreur: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}

/**
 * REDEMANDER AU REGISTRE un SIRET qu'il n'a pas encore confirmé (migration
 * 0196), juste avant ce qui le réclame : l'écran d'envoi, l'envoi du devis,
 * l'émission de la facture. Rien à faire pour un SIRET déjà confirmé, ni pour
 * une entreprise d'avant ce jour : `null`, sans appel.
 *
 * **Hors de toute transaction** : une demande au registre peut durer quatre
 * secondes, et une transaction ouverte pendant ce temps tiendrait une
 * connexion pour rien. La confirmation ne s'écrit que si le SIRET n'a pas
 * bougé entre-temps.
 *
 * **Confirmé, la facture Cause qui l'attendait part** (sa réponse du
 * 28 décembre 2026 : *« on attend »*) : la seule écriture qui lève le drapeau.
 */
export async function reconfirmerLeSiret(ctx: Ctx): Promise<VerdictDuRegistre | null> {
  const [e] = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx
      .select({ siret: entreprises.siret, siretAConfirmer: entreprises.siretAConfirmer })
      .from(entreprises)
      .where(eq(entreprises.id, ctx.entrepriseId))
      .limit(1)
  );
  if (!e?.siretAConfirmer || !e.siret) return null;
  const verdict = await demanderAuRegistre(e.siret);
  if (verdict.etat !== "trouve") return verdict;
  let confirme: { id: string }[] = [];
  try {
    confirme = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
      tx
        .update(entreprises)
        .set({ siretAConfirmer: false })
        .where(and(eq(entreprises.id, ctx.entrepriseId), eq(entreprises.siret, e.siret as string)))
        .returning({ id: entreprises.id })
    );
  } catch (erreur) {
    // Un compte en lecture seule n'envoie rien : la confirmation attendra le
    // jour où il pourra, et l'écran qui l'a demandée ne doit pas tomber pour ça.
    if (!(erreur instanceof LectureSeuleError)) throw erreur;
  }
  if (confirme.length > 0) await emettreLesFacturesEnAttente(ctx.entrepriseId);
  return verdict;
}

/**
 * LE REGISTRE REDEMANDÉ À CHAQUE HEURE pour une facture Cause qui l'attend
 * (sa demande du 28 décembre 2026 : *« J'aimerais que tout soit
 * automatisé »*). Sans lui, elle ne partait qu'au prochain geste de l'artisan
 * qui passe par le registre : un artisan qui n'envoie rien ne la recevait
 * jamais. Le réveil de chaque heure l'appelle (`/api/cron/notifications`).
 *
 * La même confirmation que ses gestes (`reconfirmerLeSiret`), qui fait partir
 * la file, sous le compte d'un patron, comme la tournée des rappels : seules
 * les entreprises dont une facture attend le registre. Rend le nombre de SIRET
 * confirmés. Une entreprise en panne n'arrête pas les autres et se reprend à
 * l'heure suivante.
 *
 * **Le registre qui ne connaît pas ce SIRET, ou le dit fermé, ne le
 * confirmera jamais** : un e-mail le dit à l'artisan, une fois par numéro
 * (`direQueLeRegistreLaBloque`, sa réponse « A » du 28 décembre 2026).
 */
export async function redemanderLeRegistrePourLaFile(): Promise<number> {
  const enAttente = await lireChaqueEntreprise(async (tx, id): Promise<{ ctx: Ctx; siret: string } | undefined> => {
    const [attend] = await tx
      .select({ id: entreprises.id, siret: entreprises.siret })
      .from(entreprises)
      .where(
        and(
          eq(entreprises.id, id),
          eq(entreprises.siretAConfirmer, true),
          isNotNull(entreprises.siret),
          exists(tx.select({ id: facturesAtlasEnAttente.id }).from(facturesAtlasEnAttente).where(eq(facturesAtlasEnAttente.entrepriseId, id)))
        )
      );
    if (!attend?.siret) return undefined;
    const [patron] = await patronsDans(tx, id);
    return patron ? { ctx: { utilisateurId: patron.utilisateurId, entrepriseId: id }, siret: attend.siret } : undefined;
  });
  let confirmes = 0;
  for (const { ctx, siret } of enAttente) {
    try {
      const verdict = await reconfirmerLeSiret(ctx);
      if (verdict?.etat === "trouve") confirmes += 1;
      else if (verdict?.etat === "inconnu" || verdict?.etat === "ferme") await direQueLeRegistreLaBloque(ctx, verdict.etat, siret);
    } catch (erreur) {
      logger.error("Registre redemandé pour une facture Cause : une entreprise a échoué", {
        entrepriseId: ctx.entrepriseId,
        erreur: erreur instanceof Error ? erreur.message : String(erreur),
      });
    }
  }
  return confirmes;
}

/**
 * LES NUMÉROS DE COMPTE de l'entreprise (migration 0200) : ceux qu'il a
 * changés dans Réglages, et la situation qui décide des autres (une société
 * met l'argent du patron au 4551, une entreprise individuelle au 108).
 */
export const numerosDesComptes = (ctx: Ctx): Promise<ComptesDeLEntreprise> => withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => lireLesComptes(tx, ctx.entrepriseId));

/** Les mêmes, dans une transaction dont l'entreprise est DÉJÀ posée : la porte de sa comptable. */
export async function lireLesComptes(tx: DbOrTx, entrepriseId: string): Promise<ComptesDeLEntreprise> {
  const [e] = await tx
    .select({ formeJuridique: entreprises.formeJuridique, numerosComptes: entreprises.numerosComptes, intitulesComptes: entreprises.intitulesComptes })
    .from(entreprises)
    .where(eq(entreprises.id, entrepriseId))
    .limit(1);
  return { situation: situationDe({ formeJuridique: e?.formeJuridique ?? null }), choisis: lireNumerosChoisis(e?.numerosComptes ?? {}), intitules: lireIntitules(e?.intitulesComptes) };
}

/**
 * Change les numéros de plusieurs catégories. Une seule règle, `numerosApres`, pour la feuille d'un compte
 * et pour la reprise du FEC de son comptable.
 */
export async function poserNumerosDeCompte(ctx: Ctx, changements: Partial<Record<CleCompta, string>>): Promise<NumerosPoses> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => changerLesNumeros(tx, ctx.entrepriseId, changements, null));
}

type NumerosPoses = { ok: true; numeros: Partial<Record<CleCompta, string>> } | { ok: false; raison: string };

/** `intitule` : celui qu'on donne au compte d'une catégorie. Un intitulé ne survit pas au dernier compte qui l'emploie. */
async function changerLesNumeros(
  tx: DbOrTx,
  entrepriseId: string,
  changements: Partial<Record<CleCompta, string>>,
  intitule: { cle: CleCompta; saisie: string | null } | null
): Promise<NumerosPoses> {
  const [e] = await tx
    .select({ formeJuridique: entreprises.formeJuridique, numerosComptes: entreprises.numerosComptes, intitulesComptes: entreprises.intitulesComptes })
    .from(entreprises)
    .where(eq(entreprises.id, entrepriseId))
    .for("update");
  if (!e) return { ok: false, raison: "Entreprise introuvable." };
  const situation = situationDe({ formeJuridique: e.formeJuridique });
  const r = numerosApres(lireNumerosChoisis(e.numerosComptes), situation, changements);
  if (!r.ok) return r;
  const intitules = lireIntitules(e.intitulesComptes);
  const nommes = intitule ? intitulesApres(intitules, r.numeros[intitule.cle]!, intitule.cle, intitule.saisie) : intitules;
  const employes = new Set(CLES_COMPTA.map((c) => numeroDuCompte(c, situation, r.choisis)));
  await tx
    .update(entreprises)
    .set({ numerosComptes: r.choisis, intitulesComptes: Object.fromEntries(Object.entries(nommes).filter(([numero]) => employes.has(numero))) })
    .where(eq(entreprises.id, entrepriseId));
  return { ok: true, numeros: r.numeros };
}

/**
 * LA FEUILLE D'UN COMPTE : son numéro et son intitulé, posés ensemble, par le
 * patron dans Réglages ou par sa comptable sous une ligne. Un intitulé nul
 * reprend celui de Cause.
 */
export const poserLeCompte = (tx: DbOrTx, entrepriseId: string, cle: CleCompta, compte: { numero: string; intitule: string | null }): Promise<NumerosPoses> =>
  changerLesNumeros(tx, entrepriseId, { [cle]: compte.numero }, { cle, saisie: compte.intitule });

export const poserLeCompteDuPatron = (ctx: Ctx, cle: CleCompta, compte: Parameters<typeof poserLeCompte>[3]): Promise<NumerosPoses> =>
  withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => poserLeCompte(tx, ctx.entrepriseId, cle, compte));

/** Tous les numéros rendus à ceux de Cause, et les intitulés avec eux. */
export async function rendreLesNumerosProposes(ctx: Ctx): Promise<void> {
  await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    await tx.update(entreprises).set({ numerosComptes: {}, intitulesComptes: {} }).where(eq(entreprises.id, ctx.entrepriseId));
  });
}

/**
 * « Vous facturez » (migration 0262, `src/lib/cadre-de-facturation.ts`) : sa
 * réponse, écrite telle quelle. L'action a déjà lu la valeur : une réponse
 * hors des trois n'arrive pas ici.
 */
export async function reglerCeQueVousFacturez(ctx: Ctx, valeur: CeQueLOnFacture): Promise<void> {
  await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    await tx
      .update(entreprises)
      .set({ ceQueVousFacturez: valeur, updatedAt: new Date() })
      .where(eq(entreprises.id, ctx.entrepriseId));
  });
}
