// Schéma de données Atlas — conforme à docs/ARCHITECTURE_DONNEES.md (v2)
// et docs/ARCHITECTURE_DONNEES_v2.1_corrections.md (v2.1, référence définitive).
//
// Outillage : Drizzle ORM (remplace Prisma — décision technique documentée dans
// docs/ARCHITECTURE_IMPLEMENTATION.md : le schema-engine de Prisma nécessite un
// téléchargement depuis binaries.prisma.sh, bloqué dans cet environnement).
// Le modèle de données lui-même est strictement identique à ce qui a été validé —
// RLS, contraintes composites, triggers et CHECK sont des mécanismes PostgreSQL,
// indépendants de l'ORM utilisé pour les déclarer.

import type { ReglagesDuPapier } from "../../lib/reglages-du-papier";
import type { LigneAvoirStockee } from "../../lib/avoir";
import type { AttestationLue } from "../../lib/attestation-lue";
import type { PrestationContrat } from "../../lib/contrats-entretien";
import type { EnTeteDuContrat } from "../repositories/contrats-entretien";
import type { SourcesVehicule } from "../../lib/vehicules";
import type { LigneImprimee } from "../../lib/ticket-imprime";
import type { PlanFige, SaisieDuPlan } from "../../lib/arrosage/plan-enregistre";
import type { PartFigee, TvaDeLAcompte } from "../../lib/exigibilite-tva";
import type { Moment } from "../../lib/disponibilites";
import type { EtatEcrit, PiecesDuDossier, ReglagesDuDossier } from "../../lib/rectifications";
import { NATURES_ABSENCE } from "../../lib/nature-absence";
import { CANAUX } from "../../lib/canal-client";
import { CE_QUE_L_ON_FACTURE } from "../../lib/cadre-de-facturation";

import {
  pgTable,
  uuid,
  text,
  timestamp,
  date,
  integer,
  smallint,
  numeric,
  unique,
  index,
  foreignKey,
  primaryKey,
  char,
  boolean,
  jsonb,
  bigint,
  bigserial,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

// --- Auth.js (tables techniques, schéma prêt — authentification non branchée dans ce lot) ---

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  /**
   * La civilité de la personne (migration 0077), avec les mêmes codes que ceux
   * de ses clients — `src/lib/civilite.ts` décide seule de ce qu'ils valent à
   * l'écran. NULL : elle ne l'a pas dite, et rien ne l'y oblige.
   */
  civilite: text("civilite", { enum: ["mr", "mme"] }),
  /** Le prénom, séparé du nom de famille (migration 0077). */
  prenom: text("prenom"),
  /**
   * Le NOM DE FAMILLE depuis la migration 0077.
   *
   * **Sur un compte antérieur, il porte encore le nom COMPLET** : `prenom` est
   * alors NULL, et l'affichage retombe dessus
   * (`src/lib/identite-personne.ts`). Aucun découpage automatique n'a été
   * fait — « Jean-Pierre de La Fontaine » ne se coupe pas par un espace.
   */
  nom: text("nom"),
  emailVerified: timestamp("email_verified", { withTimezone: true }),
  image: text("image"),
  // Authentification par identifiants (Auth.js Credentials) — hash bcrypt
  // uniquement, jamais le mot de passe en clair. Nullable : un utilisateur
  // créé via un futur provider OAuth n'en a pas besoin.
  passwordHash: text("password_hash"),
  // « Me déconnecter partout » (migration 0042) : tout jeton émis AVANT cet
  // instant est refusé par `getCurrentCtx`. Atlas ne garde aucune session en
  // base — il n'y a donc rien à supprimer pour fermer une session, mais on peut
  // refuser ce qui a été signé avant. `null` : jamais demandé.
  jetonsValidesDepuis: timestamp("jetons_valides_depuis", { withTimezone: true }),
  // La charte de couleurs choisie dans « Apparence » (migration 0047).
  //
  // **Sur la PERSONNE, pas sur l'entreprise** : c'est son goût, et la rubrique
  // vit dans l'ensemble « Moi » du sommaire. `null` = origine, celle du départ —
  // ce qui distingue « jamais choisi » de « a choisi origine ».
  charte: text("charte"),
  /**
   * Quand la fenêtre « Ta note : ton client la lira ici » lui a été montrée
   * (migration 0163) ; NULL : jamais. Une seule fois par compte, sa décision du
   * 4 novembre 2026 : « ensuite la fenêtre ne revient plus jamais ».
   */
  aideNoteDevisVueLe: timestamp("aide_note_devis_vue_le", { withTimezone: true }),
  /**
   * Quand la carte « La visite guidée » de l'accueil a été suivie ou refusée
   * (migration 0194) ; NULL : jamais. Une seule fois par compte, sa décision du
   * 23 novembre 2026 : « une seule fois au premier accueil, et qu'il puisse
   * enlever le bouton ».
   */
  visiteGuideeVueLe: timestamp("visite_guidee_vue_le", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const accounts = pgTable(
  "accounts",
  {
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    refreshToken: text("refresh_token"),
    accessToken: text("access_token"),
    expiresAt: integer("expires_at"),
    tokenType: text("token_type"),
    scope: text("scope"),
    idToken: text("id_token"),
    sessionState: text("session_state"),
  },
  (t) => [primaryKey({ columns: [t.provider, t.providerAccountId] })]
);

export const verificationTokens = pgTable(
  "verification_tokens",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: timestamp("expires", { withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.identifier, t.token] })]
);

// --- Entreprises et adhésions ---

export const entreprises = pgTable("entreprises", {
  id: uuid("id").primaryKey().defaultRandom(),
  nom: text("nom").notNull(),
  siret: text("siret"),
  // Migration 0196 : vrai tant que le registre n'a pas confirmé le SIRET tapé.
  siretAConfirmer: boolean("siret_a_confirmer").notNull().default(false),
  /**
   * La mention du répertoire des métiers, libre et facultative (migration
   * 0128) : « RM 33 », ou ce que sa chambre des métiers demandera. Aucun texte
   * trouvé ne dit ce qu'un artisan écrit à côté du SIREN depuis le RNE (2023) :
   * elle s'imprime telle qu'écrite après le SIRET, et rien si elle est vide.
   */
  numeroRm: text("numero_rm"),
  adresse: text("adresse"),
  telephone: text("telephone"),
  email: text("email"),
  iban: text("iban"),
  /** « SASU », « EI », « EURL »… Figure sur les documents (migration 0039). */
  formeJuridique: text("forme_juridique"),
  /**
   * Son métier, un nom de `METIERS` (`src/lib/metiers.ts`), migration 0270.
   * Vide : il n'a pas répondu, et la ligne de l'hivernage reste sur ses fiches.
   */
  metier: text("metier"),
  /**
   * Les numéros de compte changés dans Réglages, par catégorie (migration
   * 0200). Vide : ceux que Cause propose. Relus par `lireNumerosChoisis`.
   */
  numerosComptes: jsonb("numeros_comptes").$type<Record<string, string>>().notNull().default({}),
  /** L'intitulé qu'un compte prend à la place de celui du plan comptable, par son numéro (migration 0259). Relus par `lireIntitules`. */
  intitulesComptes: jsonb("intitules_comptes").$type<Record<string, string>>().notNull().default({}),
  /**
   * Le mois où finit l'exercice (migration 0205) : 12, l'année civile, par
   * défaut. Le journal des paiements se clôt à la fin de chaque exercice
   * (`src/lib/exercice.ts`).
   */
  moisFinExercice: smallint("mois_fin_exercice").notNull().default(12),
  /**
   * Le capital social et le RCS (migration 0072) — n'ont de sens que pour une
   * société, jamais une EI ou une micro-entreprise (`formeADuCapital`).
   * Le RCS n'a pas de second numéro : c'est le SIREN, déjà dans le SIRET.
   */
  capitalSocial: numeric("capital_social", { precision: 12, scale: 2 }),
  villeRcs: text("ville_rcs"),
  /**
   * LA DÉCENNALE ET LE MÉDIATEUR (migration 0094) — son accord du 14 septembre
   * 2026. Saisis une fois, comme le SIRET : les articles 9 et 11 des conditions
   * générales s'en remplissent, et le bas du devis comme celui de la facture
   * les portent. Avant, c'étaient deux crochets à retaper dans le texte.
   *
   * Le NOM commande, dans les deux cas : un numéro de contrat sans compagnie ne
   * prouve rien (`src/lib/mentions-obligatoires.ts`).
   */
  assureurDecennale: text("assureur_decennale"),
  // Migration 0121, son choix A du 5 octobre 2026 : les coordonnées de
  // l'assureur (loi 96-603, art. 22-2) et l'attestation jointe à chaque devis
  // et facture (C. ass. L243-2). La clé désigne un fichier qu'on ne supprime
  // jamais : les pièces déjà parties la citent.
  adresseAssureurDecennale: text("adresse_assureur_decennale"),
  attestationDecennaleCle: text("attestation_decennale_cle"),
  attestationDecennaleMime: text("attestation_decennale_mime"),
  // Migration 0124 : ce que l'IA a lu sur ce fichier, au dépôt. `null` : rien
  // n'a été lu (pas de clé, fichier déposé avant). Ne bloque jamais rien.
  attestationDecennaleLue: jsonb("attestation_decennale_lue").$type<AttestationLue>(),
  contratDecennale: text("contrat_decennale"),
  couvertureDecennale: text("couverture_decennale"),
  mediateurNom: text("mediateur_nom"),
  mediateurCoordonnees: text("mediateur_coordonnees"),
  /**
   * Où — ou si — la forme juridique, le capital et le RCS s'impriment
   * (migration 0072). Par défaut « aucune » : ces champs existaient déjà
   * (`formeJuridique`, migration 0039) sans jamais s'imprimer nulle part —
   * les faire apparaître d'un coup surprendrait qui les avait déjà saisis
   * sans le savoir.
   */
  mentionsLegalesPosition: text("mentions_legales_position", { enum: ["sous_nom", "bas", "aucune"] })
    .notNull()
    .default("aucune"),
  /**
   * Le régime de TVA, **déclaré et jamais déduit** (migration 0039).
   *
   * `facture-pdf.ts` devinait jusqu'ici la franchise en regardant si le taux
   * appliqué valait zéro — donc il tirait une situation fiscale d'un chiffre
   * saisi chantier par chantier. Les deux sens étaient faux : une franchise
   * perdait sa mention obligatoire dès qu'un 20 % traînait, un assujetti voyait
   * s'imprimer « TVA non applicable » sur une pièce comptable.
   *
   * Le défaut est « assujettie » : c'est celui qui ne change rien au
   * comportement observé jusqu'ici, et une franchise se déclare d'un geste.
   */
  regimeTva: text("regime_tva", { enum: ["assujettie", "franchise"] })
    .notNull()
    .default("assujettie"),
  /** Numéro de TVA intracommunautaire — attendu sur la facture d'un assujetti. */
  numeroTva: text("numero_tva"),
  /** Un IBAN à un nom différent de l'entreprise inquiète au lieu de rassurer. */
  titulaireCompte: text("titulaire_compte"),
  /**
   * Les conditions qui s'impriment sur un devis (migration 0040).
   *
   * **Une valeur nulle veut dire « éteint »**, sauf la validité dont le défaut
   * est celui d'avant — 30 jours, la constante de `devis-pdf.ts`. Deux champs
   * pour une seule idée (un nombre et un « actif ») finiraient par se
   * contredire (`src/lib/conditions-documents.ts`).
   */
  validiteDevisJours: integer("validite_devis_jours").default(30),
  acomptePourcent: numeric("acompte_pourcent", { precision: 5, scale: 2 }),
  delaiPaiementJours: integer("delai_paiement_jours"),
  moyensPaiement: text("moyens_paiement"),
  rappelerPenalitesDevis: boolean("rappeler_penalites_devis").notNull().default(false),
  textePiedDocuments: text("texte_pied_documents"),
  /**
   * Ses conditions générales de vente et de règlement (migration 0090),
   * imprimées après le bon pour accord. **Encodage inversé** par rapport au
   * texte de pied, parce que la case arrive REMPLIE : `null` = le texte
   * d'origine d'Atlas, `""` = tout effacé, du texte = le sien
   * (`src/lib/conditions-documents.ts`).
   */
  conditionsGenerales: text("conditions_generales"),

  /**
   * Le message qui part au client avec le devis, la facture ou le rapport
   * (migration 0062, sa demande du 23 août 2026).
   *
   * **`null` veut dire « celui d'Atlas »**, jamais « vide » : recopier le texte
   * par défaut ici à la création figerait chaque entreprise sur la version du
   * jour, et une correction ultérieure ne l'atteindrait plus.
   *
   * Le lien y est OBLIGATOIRE — c'est sa règle, et `refusDuMessage` la tient
   * pour l'écran comme pour le serveur.
   */
  messageClient: text("message_client"),

  /**
   * Les deux autres messages (migration 0075, sa décision du 7 septembre 2026).
   *
   * **`message_client` est devenu celui du DEVIS**, et ces deux-là complètent :
   * la facture et le compte rendu de passage. Un seul message pour trois
   * documents (0062) obligeait Atlas à écrire lui-même la phrase du milieu —
   * le seul morceau qu'il ne pouvait pas toucher, et celui qu'il voulait écrire.
   *
   * **`null` veut dire « celui d'Atlas »**, comme pour le devis. Et le nom
   * `passage` suit le dépôt — `composerMessageEntretien`, la fiche de passage —
   * plutôt que « fiche client », le mot du patron : le renommer se décide d'un
   * bloc (`TODO.md`), ça ne se glisse pas dans une colonne.
   */
  messageClientFacture: text("message_client_facture"),
  messageClientPassage: text("message_client_passage"),

  /**
   * L'allure de son devis et de sa facture (migration 0063, 23 août 2026).
   *
   * **`null` veut dire « comme aujourd'hui »** — sa règle : *« les réglages
   * actuels doivent être par défaut »*. Les valeurs vivent dans
   * `src/lib/allure-documents.ts`, jamais recopiées ici.
   *
   * **La feuille de chantier et le compte rendu ne sont PAS concernés** : sa
   * décision du même jour. L'une est interne, l'autre est une page web.
   */
  /**
   * Le format de ses numéros (migration 0066). `null` : celui par défaut.
   *
   * Les valeurs vivent dans `src/lib/numero-documents.ts`, jamais recopiées ici.
   */
  formatNumero: text("format_numero"),

  docTypographie: text("doc_typographie"),
  docFond: text("doc_fond"),
  docAccent: text("doc_accent"),
  /**
   * Le logo à sa place (migration 0222). `null` : comme aujourd'hui. Relu
   * contre une liste fermée par `lirePlaces` (`src/lib/places-du-papier.ts`),
   * jamais lu tel quel. Les logos en plus y ont la leur, sous leur identifiant.
   */
  docPlaces: jsonb("doc_places"),
  /**
   * La forme de son devis validé (migration 0277) : `null`, la forme Cause ;
   * sinon le tableau en cases, relu par `lireForme`
   * (`src/lib/tableau-en-cases.ts`), jamais lu tel quel.
   */
  docForme: jsonb("doc_forme"),
  /**
   * Les quatre couleurs du planning (migration 0113). `null` : celle de
   * l'apparence. Les règles vivent dans `src/lib/couleurs-planning.ts`.
   */
  planningRien: text("planning_rien"),
  planningIncomplet: text("planning_incomplet"),
  planningComplet: text("planning_complet"),
  planningAuDela: text("planning_au_dela"),
  /** Le fond des jours fériés (migration 0168) ; NULL : le bleu de l'apparence. */
  planningFerie: text("planning_ferie"),
  /** Le logo vit dans le stockage, comme une photo — la base garde sa clef. */
  logoStorageKey: text("logo_storage_key"),
  logoMime: text("logo_mime"),
  /**
   * L'image propre du fond de page (migration 0227). NULL : le fond porte son
   * logo. Sa place est dans `doc_places`, sous `fond`.
   */
  fondStorageKey: text("fond_storage_key"),
  fondMime: text("fond_mime"),
  /**
   * CE QUE SON COMPTABLE VOIT (migration 0232) : vrai, le dossier en cours
   * aussi, en lecture ; faux, ses dossiers arrêtés seulement. Vrai par défaut,
   * son choix du 8 décembre 2026.
   */
  comptableVoitEnCours: boolean("comptable_voit_en_cours").notNull().default(true),

  /**
   * Les deux rappels de la rubrique « Notifications » (migration 0043).
   *
   * `null` = éteint. Ce sont des CONFORTS, et c'est pour cela qu'ils se
   * coupent : ne plus être rappelé qu'un devis dort ne fait rien perdre — le
   * devis est toujours sur la fiche du chantier. La réponse d'un client et le
   * lien expiré, eux, n'ont pas d'interrupteur (`src/lib/rappels.ts`).
   */
  rappelChantierSansDevisJours: integer("rappel_chantier_sans_devis_jours"),
  rappelDevisSansReponseJours: integer("rappel_devis_sans_reponse_jours"),
  rappelChantierNonFactureJours: integer("rappel_chantier_non_facture_jours"),
  /**
   * Le quatrième rappel et son rythme (migration 0051).
   *
   * `rappelFactureImpayeeJours` se compte à partir de l'ÉCHÉANCE quand elle
   * existe — le délai de paiement réglé — et de l'envoi sinon : c'est le
   * « A plus B » qu'il a tranché le 16 août 2026. Le rythme, lui, n'est jamais
   * nul : on éteint le rappel par le délai, pas par le rythme.
   */
  rappelFactureImpayeeJours: integer("rappel_facture_impayee_jours"),
  rappelFactureRythmeJours: integer("rappel_facture_rythme_jours").notNull().default(7),
  // Les types qui sonnent sur le téléphone (migration 0223, sa planche du
  // 8 décembre 2026) : `TYPES_TELEPHONE`, et par défaut les seules réponses de
  // clients. Aucun SMS (sa décision du 9 décembre).
  notificationsTelephone: text("notifications_telephone")
    .array()
    .notNull()
    .default(sql`ARRAY['reponse-devis']::text[]`),
  // Les heures où la tournée des rappels sonne (migration 0244, sa demande du
  // 16 décembre 2026) : de 0 à 23, à l'heure du patron, 8 et 20 par défaut.
  // Aucune limite (sa décision du 20 décembre) : une fin avant le début
  // franchit minuit, égale au début c'est toute la journée.
  rappelsHeureDebut: smallint("rappels_heure_debut").notNull().default(8),
  rappelsHeureFin: smallint("rappels_heure_fin").notNull().default(20),
  // Combien de chantiers menés de front. 1 par défaut — le comportement d'avant
  // la migration 0019, où une seule équipe était supposée sans le dire.
  //
  // **CE NOMBRE NE FAIT PLUS QU'UN SEUL MÉTIER, depuis la migration 0067.** Il
  // dit la CAPACITÉ du planning — « 2 équipes = 2 chantiers par jour » — et
  // rien d'autre. Combien de gens l'entreprise emploie se lit désormais sur
  // `nombreSalaries` : sa demande du 26 août 2026, et les deux n'ont aucune
  // raison de coïncider (quatre salariés peuvent ne mener qu'un chantier).
  nombreEquipes: integer("nombre_equipes").notNull().default(1),
  // Combien de gens travaillent dans l'entreprise, et donc combien de noms se
  // règlent et s'affilient à une demi-journée de chantier.
  //
  // **Zéro est la valeur normale d'un artisan seul**, et non un défaut de
  // saisie : il n'a personne à affilier, et lui proposer une case à cocher lui
  // inventerait une organisation qu'il n'a pas.
  nombreSalaries: integer("nombre_salaries").notNull().default(0),
  // Le patron part-il lui-même sur les chantiers (migration 0216) ? Allumé, il
  // se coche « Vous » sur une demi-journée et compte parmi les gens du
  // planning. Éteint par défaut : un compte existant garde son planning.
  patronSurLesChantiers: boolean("patron_sur_les_chantiers").notNull().default(false),
  // Le nom qu'il s'est donné sur la ligne « Vous » (migration 0217), écrit à
  // la place de « Vous » sur le planning. NULL : « Vous ». Jamais le prénom du
  // compte, qui signe ses attestations.
  nomDuPatronAuPlanning: text("nom_du_patron_au_planning"),
  /**
   * Les zones de déplacement (migration 0167), lues par `reglageLu`
   * (`src/lib/zones-deplacement.ts`). NULL : jamais réglé, et Jours travaillés
   * l'invite alors à le faire, une fois.
   */
  zonesDeplacement: jsonb("zones_deplacement"),
  /**
   * Le patron exige-t-il un retour d'intervention en fin de chantier ?
   *
   * *« Ça sera au patron de décider »*, 8 septembre 2026. **Éteint par défaut**,
   * et ce n'est pas une timidité : l'allumer d'office bloquerait, dès la mise à
   * jour, un salarié dont le téléphone est mort à 18 h — sur un chantier, sans
   * personne à qui demander (migration 0080).
   */
  retourDemande: boolean("retour_demande").notNull().default(false),
  /**
   * Le retour exige-t-il au moins une photo ?
   *
   * N'a de sens que si `retourDemande` est vrai — c'est `ceQuiManque`
   * (`src/lib/retour-intervention.ts`) qui tient cette dépendance, et elle seule :
   * un second endroit qui la redirait finirait par exiger une photo pour un
   * retour que personne ne demande.
   */
  retourPhotoExigee: boolean("retour_photo_exigee").notNull().default(false),
  /**
   * Le patron a-t-il masqué, sur son Planning, la phrase qui propose de relier
   * un agenda ? (migration 0102, sa demande du 26 septembre 2026). Masquée,
   * elle ne revient jamais. La PANNE d'un agenda relié, elle, s'affiche quoi
   * qu'il ait masqué : ce n'est pas la même phrase.
   */
  rappelAgendaMasque: boolean("rappel_agenda_masque").notNull().default(false),
  // Comment le relevé de TVA découpe l'année. **Le mois est le défaut LÉGAL**
  // (déclaration CA3 mensuelle ; le trimestre est une option sous condition de
  // TVA due), pas une préférence d'écran — voir `drizzle/0035_periodicite_tva.sql`.
  //
  // C'est une DÉCLARATION du patron, jamais une déduction : le seuil qui ouvre
  // le trimestre porte sur la TVA due, et Atlas ne connaît que la collectée.
  periodiciteTva: text("periodicite_tva", { enum: ["mensuelle", "trimestrielle"] })
    .notNull()
    .default("mensuelle"),
  /**
   * **Quand la TVA devient exigible** (migration 0045).
   *
   * Sa demande du 14 août 2026 : *« est-ce qu'il y a une possibilité pour que la
   * facture rentre au relevé seulement une fois que le client m'a payé ? »*
   *
   * `encaissements` est le DÉFAUT LÉGAL d'une prestation de services (CGI
   * art. 269-2-c) ; les `debits` sont une **option** qui se demande à
   * l'administration. Atlas appliquait les débits sans le dire — donc invitait
   * à déclarer trop tôt. Voir `docs/QUESTIONS.md` §20.
   */
  tvaExigibilite: text("tva_exigibilite", { enum: ["encaissements", "debits"] })
    .notNull()
    .default("encaissements"),
  /**
   * CE QUE L'ARTISAN FACTURE (migration 0262) : des prestations, des ventes de
   * biens, ou les deux (`src/lib/cadre-de-facturation.ts`). NUL : pas encore
   * dit, et sa première facture le lui demande (son choix B du 27 décembre
   * 2026 : rien de coché d'office).
   */
  ceQueVousFacturez: text("ce_que_vous_facturez", { enum: CE_QUE_L_ON_FACTURE }),
  /**
   * Comment un règlement se partage entre les taux de sa pièce (migration
   * 0268, `src/lib/methode-des-taux.ts`) : à proportion, ou d'abord au taux le
   * plus haut, sa décision du 27 décembre 2026. Une facture la fige à son
   * émission (`factures.methodeDesTaux`).
   */
  methodeDesTaux: text("methode_des_taux", { enum: ["proportion", "taux_haut"] })
    .notNull()
    .default("proportion"),
  /**
   * FERMER SON COMPTE (migration 0174, question 33 de `docs/QUESTIONS.md`).
   * Demandée le jour où il appuie ; effective à la fin de ce qui est payé ;
   * le reste effacé trente jours après, par la purge. Les règles vivent dans
   * `src/lib/fermeture-compte.ts`.
   */
  fermetureDemandeeLe: timestamp("fermeture_demandee_le", { withTimezone: true }),
  fermetureLe: timestamp("fermeture_le", { withTimezone: true }),
  resteEffaceLe: timestamp("reste_efface_le", { withTimezone: true }),
  /** L'e-mail parti sept jours avant l'effacement (`aPrevenir`), une seule fois. */
  prevenuLe: timestamp("prevenu_le", { withTimezone: true }),
  /**
   * SES FACTURES AU DÉPART (migration 0209) : sa réponse en fermant ou en
   * résiliant, quand, par qui, et la phrase lue. NULL : il n'a fait aucun
   * geste, et l'on garde (`effacerAussiLesPieces`).
   */
  facturesAuDepart: text("factures_au_depart", { enum: ["garder", "effacer"] }),
  facturesAuDepartLe: timestamp("factures_au_depart_le", { withTimezone: true }),
  facturesAuDepartPar: uuid("factures_au_depart_par").references(() => users.id, { onDelete: "set null" }),
  facturesAuDepartPhrase: text("factures_au_depart_phrase"),
  /**
   * Le jour où la purge a effacé l'archive gardée dix ans (migration 0210).
   * Un déclencheur refuse de la poser avant l'échéance de la dernière pièce ;
   * plus récente que `fermetureLe`, c'est elle qui ouvre la porte des
   * déclencheurs d'immuabilité.
   */
  archiveEffaceeLe: timestamp("archive_effacee_le", { withTimezone: true }),
  /**
   * Mon année se montre-t-elle aussi sur Terminés (migration 0181) ? Sa règle
   * du 8 novembre 2026 : *« il ne faut pas que ça s'affiche de base »*. Faux
   * tant qu'il ne l'a pas allumé, dans Réglages, Mon année.
   */
  monAnneeSurTermines: boolean("mon_annee_sur_termines").notNull().default(false),
  /**
   * LES SERVICES À LA PERSONNE (migration 0178), le crédit d'impôt de ses
   * clients. **Déclarée, jamais déduite**, comme le régime de TVA : éteinte,
   * le reste est gardé et rien ne s'imprime. Les règles vivent dans
   * `src/lib/services-a-la-personne.ts`.
   */
  sapDeclaree: boolean("sap_declaree").notNull().default(false),
  /** « SAP » et neuf chiffres, ou « SIR » et le SIRET pour une coopérative. */
  sapNumero: text("sap_numero"),
  sapDeclareeLe: date("sap_declaree_le"),
  /** Le logo des services à la personne (R7232-19), dans le stockage, comme le logo. */
  sapLogoCle: text("sap_logo_cle"),
  sapLogoMime: text("sap_logo_mime"),
  /** Une activité hors services à la personne : 30 % au plus du HT de l'année. */
  sapActiviteACote: boolean("sap_activite_a_cote").notNull().default(false),
  /**
   * Le dernier numéro d'intervenant DONNÉ. Il ne redescend jamais : un
   * numéro ne se redonne pas. Seul `tirer_numero_intervenant` l'écrit.
   */
  dernierNumeroIntervenant: integer("dernier_numero_intervenant").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});

/**
 * ⚠ **CETTE TABLE PORTE LES SALARIÉS, malgré son nom** (migration 0067).
 *
 * Elle s'est appelée `equipes` tant qu'un seul nombre disait à la fois la
 * capacité du planning et combien de gens l'entreprise emploie. Sa demande du
 * 26 août 2026 a séparé les deux : `entreprises.nombre_equipes` garde la
 * capacité, `entreprises.nombre_salaries` compte les gens — et ce sont les
 * lignes d'ici qu'on affilie à une demi-journée de chantier.
 *
 * **Rien n'a changé de leur nature**, et c'est ce qu'il a demandé : *« il ne
 * faut pas changer la méthode d'affiliation des gars sur les chantiers — juste,
 * au lieu que ce soit les équipes, ce sera les noms qu'on affilie »*. Il y écrit
 * des prénoms depuis le 10 août 2026 ; ces lignes ont toujours été les gars.
 *
 * Le renommage (`equipes` → `salaries`) est une tâche à part, inscrite dans
 * `TODO.md` : il touche vingt-trois fichiers, les politiques RLS et les
 * contraintes, et le mêler à un changement de comportement mettrait en risque
 * une application qu'il utilise tous les jours.
 *
 * **`nom` est nullable, et c'est le cœur de la règle** (`ARCHITECTURE.md` §51) :
 * un nom absent est un état normal, pas une donnée manquante. Le repli
 * « Salarié 3 » est un AFFICHAGE, décidé par `libelleSalarie` dans
 * `src/lib/equipes.ts` — jamais une valeur écrite ici.
 *
 * **`entreprises.nombre_salaries` fait autorité sur le nombre.** Cette table ne
 * porte que des noms : une ligne peut donc survivre au-delà du compteur, et
 * c'est voulu — redescendre puis remonter ne doit pas effacer un nom saisi à
 * la main.
 */
/**
 * Le modèle de fiche d'entretien — UN SEUL par entreprise.
 *
 * Sa décision du 16 août 2026 : « il n'y aura qu'une seule fiche ». Rien n'est
 * rangé par client ; à chaque passage, la fiche part de ce modèle et s'ajuste.
 * Le passage lui-même — ce qui a été coché, le temps, le rapport envoyé — a sa
 * propre table (`passagesEntretien`, juste en dessous) : un modèle évolue, un
 * rapport parti chez un client ne doit JAMAIS changer.
 */
export const prestationsEntretien = pgTable(
  "prestations_entretien",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    /** « Pelouse », « Tailles »… le mot du patron, renommable. */
    famille: text("famille").notNull(),
    libelle: text("libelle").notNull(),
    /** Croissant, avec des trous : ils permettent d'insérer sans tout réécrire. */
    ordre: integer("ordre").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("prestations_entretien_ordre_idx").on(t.entrepriseId, t.ordre)]
);

/**
 * Un PASSAGE d'entretien — ce qui a été coché, un jour, chez quelqu'un.
 *
 * `clientId` est NULL tant qu'il ne l'a pas nommé : la fiche s'ouvre sans
 * client (arrangement C du 17 août 2026), elle ne s'ENVOIE pas sans lui.
 *
 * `envoyeLe`, `empreinte` et `jeton` vont ensemble — une contrainte l'impose :
 * les deux premières font la preuve de passage qui remplace les signatures, le
 * troisième est l'adresse où le client la lit. Tant qu'elles sont nulles, c'est
 * un brouillon, et un brouillon n'a pas d'adresse publique.
 */
export const passagesEntretien = pgTable(
  "passages_entretien",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    clientId: uuid("client_id").references(() => clients.id, { onDelete: "set null" }),
    jour: date("jour").notNull(),
    /** Le temps passé, à la molette. NULL tant qu'il ne l'a pas posé. */
    minutes: integer("minutes"),
    /**
     * Le temps paraît-il sur le compte rendu du CLIENT ? — sa demande du
     * 22 août 2026, planche 92.
     *
     * **Faux n'efface rien** : la durée reste ici, c'est la lecture publique
     * qui la tait. Masquer en remettant `minutes` à NULL aurait confondu « je
     * n'ai pas chronométré » et « je ne veux pas le lui dire », et lui aurait
     * fait perdre son chiffre (migration `0060`).
     */
    tempsVisible: boolean("temps_visible").notNull().default(true),
    observations: text("observations"),
    /** Recopié à l'envoi : un rapport parti ne se renomme plus (migration 0055). */
    clientNomFige: text("client_nom"),
    /**
     * Recopiée avec le nom (migration 0185) : sans elle, le PDF appelait
     * « Mr. » chaque cliente. NULL : un client sans civilité, ou disparu.
     */
    clientCiviliteFigee: text("client_civilite", { enum: ["mr", "mme", "entreprise", "public"] }),
    /**
     * L'en-tête du retour, figé à l'envoi comme celui du devis et de la facture
     * (migration 0267) : l'entreprise et les coordonnées du client que sa page
     * et son PDF portent. Un retour parti ne change plus quand une fiche bouge.
     * Se lit par `enTeteDuRetour`, jamais seul.
     */
    entrepriseNomFige: text("entreprise_nom"),
    entrepriseAdresseFigee: text("entreprise_adresse"),
    entrepriseSiretFige: text("entreprise_siret"),
    entrepriseTelephoneFige: text("entreprise_telephone"),
    entrepriseEmailFige: text("entreprise_email"),
    clientAdresseFigee: text("client_adresse"),
    clientTelephoneFige: text("client_telephone"),
    envoyeLe: timestamp("envoye_le", { withTimezone: true }),
    empreinte: char("empreinte", { length: 64 }),
    /** L'adresse publique du rapport. NULL tant qu'il n'est pas parti. */
    jeton: text("jeton"),
    /**
     * Signée sur place par le client présent, jamais obligatoire (migration
     * 0183) : le trait, son nom tel qu'il s'imprime, et quand. Tout ou rien.
     */
    signaturePng: text("signature_png"),
    signataire: text("signataire"),
    signeeLe: timestamp("signee_le", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("passages_entretien_client_idx").on(t.entrepriseId, t.clientId, t.jour),
    unique("passages_entretien_jeton_uk").on(t.jeton),
  ]
);

/**
 * Les lignes d'un passage — une COPIE du modèle, jamais une référence.
 *
 * C'est ce qui garantit qu'un rapport déjà envoyé ne change plus jamais quand
 * le modèle bouge (l'invariant du 16 août). Le récit est dans la migration
 * `0055`.
 */
export const lignesPassage = pgTable(
  "lignes_passage",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    passageId: uuid("passage_id")
      .notNull()
      .references(() => passagesEntretien.id, { onDelete: "cascade" }),
    famille: text("famille").notNull(),
    libelle: text("libelle").notNull(),
    ordre: integer("ordre").notNull(),
    faite: boolean("faite").notNull().default(false),
  },
  (t) => [unique("lignes_passage_libelle_uk").on(t.passageId, t.libelle)]
);

export const equipes = pgTable(
  "equipes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    /** 1 à 20. Porte la lettre de repli (1 → A) et l'ordre d'affichage. */
    rang: integer("rang").notNull(),
    nom: text("nom"),
    /**
     * La tête du salarié, dans le stockage : la base ne garde que la clef,
     * comme pour le logo (migration 0111). NULL est l'état normal.
     */
    photoStorageKey: text("photo_storage_key"),
    /**
     * Le titre de chef d'équipe (migration 0110). Un titre sur l'organigramme,
     * rien de plus : sa décision du 27 septembre 2026, « le chef ne voit rien
     * de plus ».
     */
    estChef: boolean("est_chef").notNull().default(false),
    /**
     * Sous qui est ce gars : UN seul chef (sa réponse du 27 septembre 2026).
     * La clé étrangère porte l'entreprise : un chef d'ailleurs est refusé par
     * la base.
     */
    chefId: uuid("chef_id"),
    /**
     * Le numéro d'intervenant (migration 0178), pour l'attestation fiscale.
     * Ni le rang (il se renumérote), ni le numéro de sécurité sociale. Tiré
     * par le déclencheur à la création de la ligne ; NULL pour une ligne
     * d'avant, jusqu'à la première lecture de l'équipe d'une entreprise
     * déclarée (`numerosDesIntervenants`).
     */
    numeroIntervenant: integer("numero_intervenant"),
    /**
     * En apprentissage (migration 0224) : l'interrupteur de sa ligne dans
     * Équipe. Allumé, ses jours d'école se disent dans sa fiche, et ce sont
     * des absences de nature `ecole`.
     */
    enApprentissage: boolean("en_apprentissage").notNull().default(false),
    /**
     * La couleur de SES jours d'école au planning (migration 0224), une par
     * apprenti. NULL : pas choisie, l'écran prend la première libre
     * (`src/lib/jours-d-ecole.ts`).
     */
    couleurEcole: text("couleur_ecole"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("equipes_entreprise_rang_uk").on(t.entrepriseId, t.rang),
    unique("equipes_numero_intervenant_uk").on(t.entrepriseId, t.numeroIntervenant),
    unique("equipes_id_entreprise_uk").on(t.id, t.entrepriseId),
    foreignKey({
      columns: [t.chefId, t.entrepriseId],
      foreignColumns: [t.id, t.entrepriseId],
      name: "equipes_chef_fk",
    }),
  ]
);

/**
 * Les équipes affectées à un chantier, DEMI-JOURNÉE PAR DEMI-JOURNÉE.
 *
 * **Ses deux demandes du 21 août 2026**, éprouvées sur la planche 84
 * (`appli/planning-simple.html`) avant d'être codées :
 *
 *   · *« je dois pouvoir mettre TOUTES les équipes si je le souhaite, sur la
 *     même demi-journée — tout le monde le matin, puis tout le monde
 *     l'aprem »* ;
 *   · *« Paul le matin, Julien et Paul l'après-midi : il faut que tout soit
 *     INDÉPENDANT »*.
 *
 * Une colonne sur `chantiers` ne pouvait répondre ni à l'une ni à l'autre. Elle
 * a donc été retirée plutôt que doublée : deux endroits pour la même réponse
 * finissent par ne plus dire la même chose.
 *
 * Une ligne absente n'est pas « personne y va » au sens d'un choix : c'est
 * « reste à décider ». C'est ce que le planning peint en hachuré.
 *
 * **ET DEPUIS LE 15 SEPTEMBRE 2026, UNE LIGNE PORTE SON JOUR** (migration
 * 0093) — sa plainte sur un chantier de huit jours : *« si le 4ᵉ jour je
 * décide de ne pas mettre Julien, ça l'enlève partout, et ça faut pas »*.
 * `jour` NULL est la ligne d'avant, et garde son sens : elle vaut pour
 * chaque jour posé. Une seule fonction la lit ainsi — `deplierEquipes`,
 * `src/lib/equipes-par-jour.ts` — et le premier geste sur le chantier la
 * remplace par des lignes datées.
 */
export const equipesDuChantier = pgTable(
  "equipes_du_chantier",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    chantierId: uuid("chantier_id").notNull(),
    /**
     * `matin` ou `apres_midi` — le même vocabulaire que `creneauDebut`. Typée
     * comme la base la contraint (`CHECK`, migrations 0058 et 0085) : un
     * lecteur n'a rien à trier, un écrivain ne peut pas y mettre autre chose.
     */
    demi: text("demi").$type<Moment>().notNull(),
    /** Le jour, ou NULL = tous les jours posés (les lignes d'avant 0093). */
    jour: date("jour"),
    /**
     * Le salarié coché, ou NULL : **le patron** (migration 0216). Il n'a pas
     * de ligne dans `equipes`, qui porte les salariés ; les jointures sur
     * `equipes` l'écartent donc d'elles-mêmes de ce qui ne compte qu'eux.
     */
    equipeId: uuid("equipe_id").references(() => equipes.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // NULLS NOT DISTINCT en base (0093) : deux lignes sans jour restent un doublon.
    unique("equipes_du_chantier_uk").on(t.chantierId, t.jour, t.demi, t.equipeId),
    index("equipes_du_chantier_idx").on(t.entrepriseId, t.chantierId),
    foreignKey({
      columns: [t.chantierId, t.entrepriseId],
      foreignColumns: [chantiers.id, chantiers.entrepriseId],
      name: "equipes_du_chantier_chantier_entreprise_fk",
    }).onDelete("cascade"),
  ]
);

/**
 * Les jours où une équipe n'est pas là.
 *
 * *Le patron, le 14 août 2026 : « une équipe qui doit partir en déplacement
 * pour cinq jours ».* Retenu sur maquette (`docs/maquettes/55`, proposition A).
 *
 * **Bornes incluses des deux côtés** — « du 8 au 12 » comprend le 8 et le 12.
 * Une absence d'un seul jour porte deux fois la même date : cas ordinaire.
 *
 * **Ce n'est pas un registre de congés** : ni solde, ni validation, ni
 * salarié. Une équipe est une file du planning, pas une personne
 * (`ARCHITECTURE.md` §88). Le motif ne sert qu'à ce que le patron se
 * souvienne ; aucun calcul ne le lit.
 */
/**
 * OÙ UN CHANTIER EST POSÉ — une ligne par demi-journée (10 septembre 2026).
 *
 * **Sa demande, devant la planche `appli/liberer-une-demi-journee.html` :**
 * *« je clique sur le matin, il devient vert et le matin du vendredi devient
 * libre, et une demi-journée de Mr Julien sort ; à la place on ajoute un
 * chantier comme d'habitude, et la demi-journée retirée peut être replacée. »*
 *
 * **Les trois colonnes de `chantiers` ne savent décrire qu'un bloc d'un seul
 * tenant** — « deux jours à partir du vendredi après-midi ». Libérer une
 * demi-journée au milieu casse cette forme, et aucune colonne de plus ne la
 * réparerait : ce n'est pas une valeur qui manque, c'est un ENSEMBLE.
 *
 * **`dureeDemiJournees` garde son sens : ce que le chantier DEMANDE**, lu de la
 * dictée ou du devis. Cette table dit où il est POSÉ. Leur écart est exactement
 * ce qui attend une place dans « Sans date ».
 *
 * **Aucune ligne = le chantier d'avant**, calculé de ses trois colonnes
 * (`creneauxDuChantier`). Rien n'a été recopié à la migration : le lire
 * autrement libérerait d'un coup des demi-journées déjà prises
 * (migration 0085).
 */
export const creneauxChantier = pgTable(
  "creneaux_chantier",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    chantierId: uuid("chantier_id")
      .notNull()
      .references(() => chantiers.id, { onDelete: "cascade" }),
    jour: date("jour").notNull(),
    /**
     * `matin` ou `apres_midi` — le même vocabulaire que `creneauDebut`. Typée
     * comme la base la contraint (`CHECK`, migrations 0058 et 0085) : un
     * lecteur n'a rien à trier, un écrivain ne peut pas y mettre autre chose.
     */
    demi: text("demi").$type<Moment>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("creneaux_chantier_unique").on(t.chantierId, t.jour, t.demi),
    index("creneaux_chantier_entreprise_jour_idx").on(t.entrepriseId, t.jour),
  ]
);

export const absencesEquipe = pgTable("absences_equipe", {
  id: uuid("id").primaryKey().defaultRandom(),
  entrepriseId: uuid("entreprise_id")
    .notNull()
    .references(() => entreprises.id, { onDelete: "cascade" }),
  equipeId: uuid("equipe_id")
    .notNull()
    .references(() => equipes.id, { onDelete: "cascade" }),
  /** Premier jour d'absence, inclus. Format « AAAA-MM-JJ ». */
  premierJour: date("premier_jour").notNull(),
  /** Dernier jour d'absence, inclus. */
  dernierJour: date("dernier_jour").notNull(),
  /**
   * ─── L'ABSENCE PEUT NE PRENDRE QU'UNE DEMI-JOURNÉE — 8 septembre 2026 ────
   *
   * Sa question : *« je peux les mettre seulement le matin ou seulement
   * l'après-midi ? Sinon il faut corriger ça. »* La réponse était non, et un
   * rendez-vous d'une heure lui coûtait la journée entière de son gars.
   *
   * **Deux bornes, pas deux booléens** : « du jeudi après-midi au lundi matin »
   * n'a pas de sens en booléens (ils excluraient TOUS les matins de la
   * période). Voir `drizzle/0076_absence_demi_journee.sql`.
   *
   * Par défaut la journée entière — les absences déjà notées ne changent pas
   * de sens, et aucune date bloquée ne se rouvre.
   */
  premierDemi: text("premier_demi").notNull().default("matin"),
  dernierDemi: text("dernier_demi").notNull().default("apres_midi"),
  /** La note libre du patron, « pour vous » : elle ne part nulle part. */
  motif: text("motif"),
  /**
   * La NATURE, faite pour partir chez le comptable (migration 0165) : congé,
   * maladie, sans solde, déplacement, formation, autre. NULL : personne ne
   * l'a dite. Ce qui compte travaillé se décide dans `src/lib/nature-absence.ts`.
   */
  nature: text("nature", { enum: NATURES_ABSENCE }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});

/**
 * Les jours travaillés corrigés à la main, un salarié et un mois par ligne
 * (migration 0166). Le CALCUL ne s'écrit pas : il se refait à chaque ouverture
 * (`src/lib/jours-travailles.ts`). Seul ce que le patron a changé est ici.
 *
 * **Le salarié se désigne par son rang**, comme ses absences et son nom : la
 * ligne d'équipe n'existe pas toujours en base.
 */
export const joursTravaillesCorriges = pgTable(
  "jours_travailles_corriges",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    rang: integer("rang").notNull(),
    /** « 2026-11 ». */
    mois: text("mois").notNull(),
    /** Le chiffre saisi, par demi-journée. NULL : le calcul fait foi. */
    jours: numeric("jours", { precision: 4, scale: 1 }),
    /** Pourquoi il a changé (`MOTIFS_EN_MOINS`, `MOTIFS_EN_PLUS`). */
    motif: text("motif"),
    /** Les cases de zone corrigées : `{ "z0": 3, "hors": 1 }`. */
    zones: jsonb("zones").$type<Record<string, number>>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("jours_travailles_corriges_uk").on(t.entrepriseId, t.rang, t.mois)]
);

/**
 * LES LOGOS EN PLUS (migration 0222) : sa demande du 9 décembre 2026, *« faut
 * aussi la possibilité d'ajouter plusieurs logo »*. Le sien reste
 * `entreprises.logo_storage_key`, le premier ; ceux-ci le suivent, dans l'ordre
 * où il les a ajoutés, trois au plus (`LOGOS_AU_PLUS`). Leur place vit dans
 * `entreprises.doc_places`, sous leur identifiant.
 */
export const logosDocuments = pgTable(
  "logos_documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    storageKey: text("storage_key").notNull(),
    mime: text("mime").notNull(),
    creeLe: timestamp("cree_le", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("logos_documents_entreprise_idx").on(t.entrepriseId, t.creeLe)]
);

/**
 * L'ALLURE DE LA FACTURE, ET CE QUI ATTEND « VALIDER » (migration 0253, sa
 * demande du 22 décembre 2026). Une ligne par document et par état. L'allure
 * validée du DEVIS n'y vit pas : elle reste dans `entreprises` et
 * `logos_documents`, et la base refuse qu'elle s'écrive ici. Sans ligne
 * (`facture`, `valide`), la facture porte celle du devis.
 *
 * `reglages` se relit par `lireReglages` (`src/lib/reglages-du-papier.ts`).
 */
export const alluresDocuments = pgTable(
  "allures_documents",
  {
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    document: text("document").$type<"devis" | "facture">().notNull(),
    etat: text("etat").$type<"brouillon" | "valide">().notNull(),
    reglages: jsonb("reglages").$type<ReglagesDuPapier>().notNull(),
    majLe: timestamp("maj_le", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ name: "allures_documents_pk", columns: [t.entrepriseId, t.document, t.etat] })]
);

// Correction v2.1 §3 : "prochain_numero_devis" représente le PROCHAIN numéro
// disponible (pas le dernier attribué). Initialisé à 1 à la création de
// l'entreprise, consommé par UPDATE ... RETURNING (voir withEntreprise / repository devis).
export const entrepriseCompteurs = pgTable("entreprise_compteurs", {
  entrepriseId: uuid("entreprise_id")
    .primaryKey()
    .references(() => entreprises.id, { onDelete: "cascade" }),
  prochainNumeroDevis: integer("prochain_numero_devis").notNull().default(1),
  // Suite distincte de celle des devis : mêler les deux rendrait illisible
  // la numérotation continue qu'attend un contrôle fiscal.
  prochainNumeroFacture: integer("prochain_numero_facture").notNull().default(1),
  /**
   * L'année à laquelle chaque compteur se rapporte (migration 0066).
   *
   * **Sa décision du 26 août 2026 : le compteur repart à 1 au 1ᵉʳ janvier.**
   * Sans cette colonne, rien ne dirait si le dernier numéro attribué est de
   * cette année ou de la précédente — on ne saurait pas s'il faut continuer ou
   * recommencer. Deux suites distinctes, donc deux années : un devis peut
   * partir en décembre et sa facture en janvier.
   */
  anneeDevis: integer("annee_devis"),
  anneeFacture: integer("annee_facture"),
  /**
   * La suite des avoirs (migration 0101), à part de celle des factures : un
   * avoir numéroté dans la suite des factures y laisserait un trou.
   */
  prochainNumeroAvoir: integer("prochain_numero_avoir").notNull().default(1),
  anneeAvoir: integer("annee_avoir"),
});

// Correction v2.1 §1 : remplace le lien direct utilisateur → entreprise.
export const membresEntreprise = pgTable(
  "membres_entreprise",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    utilisateurId: uuid("utilisateur_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /**
     * **Quatre rôles depuis la migration 0071**, et `membre` n'existe plus : il
     * a été repris en `salarie` (migration 0065), le plus fermé de tous. La
     * contrainte qui les tient vit en BASE, pas seulement ici — cette
     * énumération-ci ne produit aucun garde-fou côté PostgreSQL.
     *
     * **Le défaut reste `salarie`, et il ne bougera pas.** Une ligne insérée
     * sans rôle explicite doit naître avec le moins de droits possible : c'est
     * le seul défaut qui ne puisse jamais élargir un accès par distraction.
     *
     * Ce que chaque rôle atteint est décidé une seule fois, dans
     * `src/lib/acces-roles.ts` : ni cet écran-ci ni cette table ne le savent.
     */
    role: text("role", { enum: ["proprietaire", "facturation", "commercial", "salarie"] })
      .notNull()
      .default("salarie"),
    /**
     * Ce que la personne voit du planning — un réglage PAR PERSONNE, jamais par
     * rôle (sa décision du 13 août 2026). Le défaut est « tout » : restreindre
     * est un geste.
     */
    porteePlanning: text("portee_planning", { enum: ["tout", "ses_equipes"] }).notNull().default("tout"),
    /**
     * La file du planning que cette personne tient. **NULL est l'état normal**
     * pour un patron, un commercial, et un salarié qui voit tout : dans Atlas
     * une équipe est une file du planning, pas un groupe de personnes.
     */
    equipeId: uuid("equipe_id").references(() => equipes.id, { onDelete: "set null" }),
    /**
     * QUI est cette personne dans la liste des salariés — posé une fois par le
     * patron (migration 0111). Distinct d'`equipeId`, qui dit ce qu'elle VOIT.
     * Relié, sa photo est celle de la ligne ; sinon, `photoStorageKey`.
     */
    salarieId: uuid("salarie_id").references(() => equipes.id, { onDelete: "set null" }),
    /** La photo d'un compte qui n'est relié à aucun nom (patron, commercial…). */
    photoStorageKey: text("photo_storage_key"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("membres_entreprise_uk").on(t.entrepriseId, t.utilisateurId)]
);

// --- Clients ---

export const clients = pgTable(
  "clients",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    nom: text("nom").notNull(),
    // **NULL est un état normal, pas une donnée manquante** — une société n'est
    // ni « Mr » ni « Mme », et un client saisi à la volée n'a pas toujours eu
    // droit à un appui de plus. Ce que NULL vaut à l'écran est décidé dans
    // `src/lib/civilite.ts`, jamais ici (migration 0038).
    civilite: text("civilite", { enum: ["mr", "mme", "entreprise", "public"] }),
    telephone: text("telephone"),
    adresse: text("adresse"),
    email: text("email"),
    /**
     * Le numéro de TVA d'une entreprise cliente (migration 0118). Retenu ici
     * pour être proposé sur sa prochaine facture en sous-traitance, et toujours
     * modifiable sur la facture (son choix 5B du 3 octobre 2026). NUL : un
     * particulier, ou un numéro jamais donné.
     */
    numeroTva: text("numero_tva"),
    /** Le SIRET d'une entreprise cliente (migration 0119), recopié sous son nom. */
    siret: text("siret"),
    /**
     * Le code service d'un client public (migration 0137), celui que Chorus Pro
     * vérifie à la lettre près. Recopié sur chaque facture, où il se change
     * pour elle seule.
     */
    codeService: text("code_service"),
    /**
     * Une entreprise établie hors de France (migration 0263, sa réponse A du 27
     * décembre 2026). Elle n'a pas de SIRET, et sa facture ne passe pas par la
     * facture électronique (`recoitLaFactureElectronique`). NUL : jamais dit,
     * donc en France, comme la case décochée.
     */
    aLEtranger: boolean("a_l_etranger"),
    // Canal convenu avec le client pour l'envoi du devis (docs/AGENT.md §2.1).
    // Sans lui, l'envoi est impossible : mieux vaut bloquer qu'envoyer dans le vide.
    // WhatsApp depuis la migration 0234 ; la liste vit dans `canal-client.ts`.
    canalCommunication: text("canal_communication", { enum: CANAUX }),
    /**
     * L'hivernage de son arrosage (migration 0171, sa planche du 5 novembre
     * 2026). Trois faits posés par LUI, sur la fiche du client ou dans ses
     * coordonnées, jamais devinés d'une ligne de facture. NULL : jamais
     * demandé, et c'est ce qui fait paraître la question (`src/lib/hivernage.ts`).
     * Un devis accepté qui écrit « arrosage automatique » le dit sans qu'il
     * réponde (`sonArrosage`) : la pièce le porte, rien ne se recopie ici.
     */
    arrosageAutomatique: boolean("arrosage_automatique"),
    /**
     * Le jour où il a répondu sur l'arrosage (migration 0269) : sa réponse
     * passe devant une pièce plus ancienne, une pièce plus récente passe
     * devant elle. Une réponse d'avant la migration porte le jour où elle est
     * passée : au plus tard ce jour-là. NULL : jamais répondu.
     */
    arrosageReponduLe: date("arrosage_repondu_le"),
    hivernageParNous: boolean("hivernage_par_nous"),
    /** Le jour où l'hivernage a été fait. Il vaut pour la saison qui le contient. */
    hiverneLe: date("hiverne_le"),
    // Effacement à la demande (docs/RGPD.md §5). Un client effacé n'est pas une
    // ligne supprimée : ce que la loi impose de conserver subsiste, et le motif
    // dit quoi et pourquoi.
    effaceLe: timestamp("efface_le", { withTimezone: true }),
    conservationMotif: text("conservation_motif"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdBy: uuid("created_by").references(() => users.id),
  },
  (t) => [
    unique("clients_id_entreprise_uk").on(t.id, t.entrepriseId), // support des FK composites enfants
    index("clients_entreprise_deleted_idx").on(t.entrepriseId, t.deletedAt),
    index("clients_entreprise_nom_idx").on(t.entrepriseId, t.nom),
  ]
);

// --- Contrats d'entretien (migration 0107) ---

/**
 * Le contrat d'entretien d'un client : ses prestations, sa période, sa
 * facturation. Sa demande du 26 septembre 2026, planches 128 et 129.
 *
 * **Les prestations en jsonb**, tenues par `relireContrat` : un contrat envoyé
 * se fige avec ses lignes, comme un avoir (0101). Ses passages sont des
 * chantiers, rattachés par `chantiers.contratEntretienId`.
 */
export const contratsEntretien = pgTable(
  "contrats_entretien",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    clientId: uuid("client_id").notNull(),
    statut: text("statut", { enum: ["brouillon", "envoye", "accepte", "refuse"] }).notNull().default("brouillon"),
    debut: date("debut").notNull(),
    dureeMois: integer("duree_mois").notNull(),
    reconduit: boolean("reconduit").notNull().default(true),
    facturation: text("facturation", { enum: ["passage", "mois"] }).notNull().default("passage"),
    avecCompteRendu: boolean("avec_compte_rendu").notNull().default(false),
    prestations: jsonb("prestations").$type<PrestationContrat[]>().notNull().default([]),
    tauxTva: numeric("taux_tva", { precision: 5, scale: 2 }).notNull(),
    jeton: text("jeton").unique(),
    empreinte: char("empreinte", { length: 64 }),
    envoyeLe: timestamp("envoye_le", { withTimezone: true }),
    reponduLe: timestamp("repondu_le", { withTimezone: true }),
    reponseAdresseIp: text("reponse_adresse_ip"),
    reponseAgent: text("reponse_agent"),
    /** Le trait du client, signé au doigt sur son lien (migration 0184). */
    signaturePng: text("signature_png"),
    /**
     * L'entreprise et le client tels que le contrat les imprime, figés à son
     * envoi (migration 0264), comme le devis et la facture figent les leurs. Un
     * brouillon n'en a pas : il montre le jour (`enTeteDuContrat`).
     */
    enTeteFige: jsonb("en_tete_fige").$type<EnTeteDuContrat>(),
    // Retiré de « Vos chantiers » par un glissement, sans rien effacer : le
    // lien du client reste ouvert (migration 0114).
    retireDeLaListeAt: timestamp("retire_de_la_liste_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  },
  (t) => [
    unique("contrats_entretien_id_entreprise_uk").on(t.id, t.entrepriseId),
    index("contrats_entretien_client_idx").on(t.entrepriseId, t.clientId),
    index("contrats_entretien_statut_idx").on(t.entrepriseId, t.statut),
    foreignKey({
      columns: [t.clientId, t.entrepriseId],
      foreignColumns: [clients.id, clients.entrepriseId],
      name: "contrats_entretien_client_entreprise_fk",
    }),
  ]
);

/**
 * L'envoi des dates d'un mois au client d'un contrat : un lien pour tous ses
 * passages du mois (migration 0108, planche 130). Les dates elles-mêmes sont
 * celles des passages posés au planning ; cette ligne ne les recopie pas.
 */
export const envoisDatesContrat = pgTable(
  "envois_dates_contrat",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    contratEntretienId: uuid("contrat_entretien_id").notNull(),
    mois: date("mois").notNull(),
    jeton: text("jeton").notNull().unique(),
    canal: text("canal", { enum: CANAUX }).notNull(),
    autreDateAutorisee: boolean("autre_date_autorisee").notNull().default(true),
    envoyeLe: timestamp("envoye_le", { withTimezone: true }).notNull().defaultNow(),
    reponduLe: timestamp("repondu_le", { withTimezone: true }),
    reponseAdresseIp: text("reponse_adresse_ip"),
    reponseAgent: text("reponse_agent"),
  },
  (t) => [
    unique("envois_dates_contrat_mois_uk").on(t.contratEntretienId, t.mois),
    index("envois_dates_contrat_entreprise_idx").on(t.entrepriseId, t.mois),
    foreignKey({
      columns: [t.contratEntretienId, t.entrepriseId],
      foreignColumns: [contratsEntretien.id, contratsEntretien.entrepriseId],
      name: "envois_dates_contrat_contrat_fk",
    }).onDelete("cascade"),
  ]
);

// --- Chantiers ---

export const chantiers = pgTable(
  "chantiers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    clientId: uuid("client_id"), // nullable — correction v2 §2 ; FK composite ci-dessous
    nom: text("nom").notNull(),
    adresseChantier: text("adresse_chantier"),

    // **Où se trouve ce chantier, quand on a su le situer.**
    //
    // NULL est un état NORMAL et le restera : l'adresse est un champ libre — un
    // lieu-dit, « derrière l'église », un chantier créé avant la migration 0047.
    // Ce qui s'appuie dessus doit savoir le DIRE plutôt que se taire.
    //
    // `adresseSituee` garde l'adresse exacte qui a produit ces coordonnées : si
    // elle diffère de `adresseChantier`, le patron a corrigé l'adresse depuis, et
    // des coordonnées posées sur l'ancienne seraient pires que pas de
    // coordonnées du tout.
    latitude: numeric("latitude", { precision: 9, scale: 6 }),
    longitude: numeric("longitude", { precision: 9, scale: 6 }),
    adresseSituee: text("adresse_situee"),

    // Jalons métier datés — correction v2 §3. NULL = étape non atteinte.
    informationsVerifieesAt: timestamp("informations_verifiees_at", { withTimezone: true }),
    prixValideAt: timestamp("prix_valide_at", { withTimezone: true }),
    devisGenereAt: timestamp("devis_genere_at", { withTimezone: true }),
    devisEnvoyeAt: timestamp("devis_envoye_at", { withTimezone: true }),
    /**
     * Le chantier en sous-traitance, sans TVA (migration 0119) — son choix B
     * du 4 octobre 2026 : décoché d'office. Basculer met à zéro les taux de
     * ses lignes de prix et du devis, et garde ceux d'avant
     * (`tauxAvantAutoliquidation`) ; chaque version du devis en repart.
     */
    autoliquidation: boolean("autoliquidation").notNull().default(false),
    tauxAvantAutoliquidation: jsonb("taux_avant_autoliquidation").$type<{
      facture: string;
      lignes: Record<string, string | null>;
    }>(),
    datePlanifiee: date("date_planifiee"), // non-null = "planifié"
    // Le moment où l'intervention commence, et sa durée réservée en
    // demi-journées. NULL sur tout chantier planifié avant la migration 0019 :
    // il est alors lu comme « journée entière à partir du matin », c'est-à-dire
    // exactement ce qu'il était (`departDuChantier`, src/lib/disponibilites.ts).
    // Le CHECK de la migration 0019 n'y laisse que les deux moments.
    creneauDebut: text("creneau_debut").$type<Moment>(),
    dureeDemiJournees: integer("duree_demi_journees"),
    // Le texte dicté (« 2 jours »), distinct de la durée réservée ci-dessus :
    // faire dépendre le planning d'une chaîne de caractères serait le rendre
    // faux au premier mot mal orthographié.
    dureePrevue: text("duree_prevue"),
    // Jalons de fin de chantier (docs/AGENT.md §2.3).
    termineAt: timestamp("termine_at", { withTimezone: true }),
    factureEnvoyeeAt: timestamp("facture_envoyee_at", { withTimezone: true }),
    /**
     * Le jour du dernier « Plus tard » sur le rappel d'impayé (migration 0051).
     *
     * **Ici et pas sur `factures`, et ce n'est pas un rangement** :
     * `trg_facture_immuable` refuse toute écriture sur une facture émise, date
     * d'affichage comprise. La relation étant de un à un, le chantier la porte
     * sans qu'on perde rien — et l'invariant comptable reste entier.
     */
    rappelFactureRepousseLe: date("rappel_facture_repousse_le"),
    /**
     * Le contrat d'entretien dont ce chantier est un PASSAGE (migration 0107),
     * et sa clé « prestation-année-mois-rang » (`passagesArrives`). Les deux
     * ensemble ou aucun ; la base tient la paire unique, ce qui rend l'arrivée
     * des passages idempotente.
     */
    contratEntretienId: uuid("contrat_entretien_id"),
    contratPassage: text("contrat_passage"),
    tailleEquipe: text("taille_equipe"),
    /**
     * Le pense-bête de CE chantier — « penser à prendre le broyeur ».
     *
     * Sa demande du 23 août 2026. **Jamais imprimée** : ni sur le devis, ni sur
     * le PDF sans les prix. C'est sa décision, et sa raison tient en une
     * phrase — *« les salariés auront accès au planning ; justement, c'est pour
     * cela que je voulais le devis sans les prix »*. Le PDF est le devis
     * expurgé ; la note vit sur la feuille de chantier, que ses gars ouvrent
     * depuis le planning.
     *
     * Bornée en base à 2 000 caractères (migration 0060) : elle descend avec
     * la liste entière du planning, et un copier-coller malheureux alourdirait
     * chaque lecture.
     */
    note: text("note"),
    /**
     * Les travaux écrits à la main, pour un client posé au planning sans
     * devis — sa réponse du 7 octobre 2026 (`appli/travaux-sans-devis.html`).
     * Lus seulement tant qu'aucun devis n'est parti : ensuite, les lignes du
     * devis prennent leur place (`travauxAffiches`). Migration 0126.
     */
    travauxALaMain: text("travaux_a_la_main").array().notNull().default(sql`'{}'::text[]`),
    /**
     * Les travaux ajoutés à côté du devis, sur la fiche seulement — sa règle
     * du 26 décembre 2026 : *« en aucun cas que ça ne rajoute un travail sur le
     * devis »*. Lus après les lignes du devis, et gardés quand un devis part
     * (`travauxAffiches`). Migration 0261.
     */
    travauxEnPlus: text("travaux_en_plus").array().notNull().default(sql`'{}'::text[]`),
    /**
     * Le téléphone d'un chantier SANS fiche client : « Autre chose », pour un
     * client facturé ailleurs (sa demande du 8 novembre 2026, migration 0176).
     * Avec une fiche, c'est le numéro de la fiche qui compte
     * (`listerChantiersPourPlanning`).
     */
    telephone: text("telephone"),
    /**
     * CE QU'EST CE CHANTIER, quand ce n'est pas un chantier ordinaire
     * (migration 0171). « hivernage » : posé depuis la fiche d'un client par
     * « Le prévoir ». C'est cette marque, jamais le libellé, qui fait porter
     * la goutte au planning et dire « Prévu le… » à la fiche.
     */
    nature: text("nature", { enum: ["hivernage"] }),
    // **Qui tient ce chantier vit dans `equipesDuChantier`, plus ici.** La
    // colonne `equipe_id` portait UNE équipe, pour le chantier entier ; il en
    // veut plusieurs, et différentes le matin et l'après-midi (migration 0058).
    // La garder à côté aurait fait deux vérités sur la même question — celle du
    // planning et celle de la feuille de route, qui auraient divergé au premier
    // retrait (`CLAUDE.md` §3).

    /**
     * Ses deux réponses sur un devis repris par « Dernier devis » (migration
     * 0106) : « oui » ou « non » au tarif du jour, et la hausse appliquée aux
     * lignes reprises. NULL sur tout chantier qui n'est pas une reprise.
     */
    repriseGrille: text("reprise_grille").$type<"oui" | "non">(),
    hausseReprise: numeric("hausse_reprise", { precision: 4, scale: 1 }),

    // Retiré de « Vos chantiers » par un glissement quand son devis attend le
    // client : rien n'est effacé, le lien reste ouvert, et la ligne revient à
    // sa réponse (migration 0114, `retireDeLaListe`).
    retireDeLaListeAt: timestamp("retire_de_la_liste_at", { withTimezone: true }),

    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdBy: uuid("created_by").references(() => users.id),
    updatedBy: uuid("updated_by").references(() => users.id),
  },
  (t) => [
    unique("chantiers_id_entreprise_uk").on(t.id, t.entrepriseId),
    index("chantiers_entreprise_deleted_idx").on(t.entrepriseId, t.deletedAt),
    index("chantiers_entreprise_client_idx").on(t.entrepriseId, t.clientId),
    index("chantiers_entreprise_date_planifiee_idx").on(t.entrepriseId, t.datePlanifiee),
    // FK composite : un chantier ne peut référencer un client que de la même entreprise.
    foreignKey({
      columns: [t.clientId, t.entrepriseId],
      foreignColumns: [clients.id, clients.entrepriseId],
      name: "chantiers_client_entreprise_fk",
    }).onDelete("set null"),
    foreignKey({
      columns: [t.contratEntretienId, t.entrepriseId],
      foreignColumns: [contratsEntretien.id, contratsEntretien.entrepriseId],
      name: "chantiers_contrat_entretien_fk",
    }),
  ]
);

// --- Prestations / matériel (listes éditables de l'écran Informations) ---

export const prestations = pgTable(
  "prestations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id").notNull(),
    chantierId: uuid("chantier_id").notNull(),
    libelle: text("libelle").notNull().default(""),
    // --- Ce que la dictée dit vraiment, chacun dans son champ (0068) --------
    //
    // Jusqu'au 26 août 2026, tout cela vivait collé dans `libelle` : le modèle
    // rendait « 800 » et « ml », et on les recollait au nom faute d'endroit où
    // les poser. Quatre morceaux de code les en ressortaient ensuite à coups
    // d'expressions régulières.
    //
    // **Toutes nullables, `aConfirmer` compris.** NULL dit « on ne sait pas » ;
    // `false` dirait « on a regardé, il n'y a pas de doute ». Les prestations
    // d'avant cette date sont dans le premier cas, et rien ne doit prétendre le
    // contraire.
    quantite: numeric("quantite", { precision: 10, scale: 2 }),
    unite: text("unite"),
    nature: text("nature"),
    espece: text("espece"),
    methode: text("methode"),
    /** Ce qui se mesure et gouverne le prix : `diametreCm`, `hauteurM`, `longueurMl`, `tonnageT`. */
    caracteristiques: jsonb("caracteristiques").$type<Record<string, number | string>>(),
    aConfirmer: boolean("a_confirmer"),
    /**
     * Le prix HT qu'il a DICTÉ pour ce travail (migration 0135). Sa parole pour
     * ce chantier : il passe avant ses grilles et ses tarifs. NULL s'il n'en a
     * prononcé aucun.
     */
    prixDicte: numeric("prix_dicte", { precision: 12, scale: 2 }),
    /**
     * La façon de faire qu'il a dictée, en une phrase (migration 0162, sa
     * planche du 4 novembre 2026) : elle s'écrit sous le nom de la ligne du
     * devis qui vend ce travail. NULL : rien de dicté, ou une dictée d'avant.
     */
    detail: text("detail"),
    /**
     * La forme de son libellé, telle qu'il l'a dictée : gras, taille, surligné
     * (migration 0230, `src/lib/forme-dictee.ts`). Elle habille la ligne du
     * devis qui vend ce travail. NULL : aucune forme dictée.
     */
    miseEnForme: jsonb("mise_en_forme"),
    /**
     * Le travail que cet accessoire (évacuation, broyage) sert, tel que le
     * modèle l'a lu dans la dictée (migration 0218). Le renvoi, avec
     * l'entreprise et `ON DELETE SET NULL`, est écrit dans la migration.
     */
    accompagneId: uuid("accompagne_id"),
    /**
     * L'artisan a posé lui-même ces valeurs (migration 0070).
     *
     * **Le dépôt n'avait aucune provenance**, et il en fallait une : sans elle,
     * une quantité corrigée à la main et une quantité lue par un modèle se
     * ressemblent, et le produit refusait de chiffrer dès que le libellé disait
     * autre chose que la colonne — même quand c'est LUI qui avait tranché.
     */
    corrigeParHumain: boolean("corrige_par_humain").notNull().default(false),
    ordre: integer("ordre").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("prestations_entreprise_chantier_idx").on(t.entrepriseId, t.chantierId),
    // De quoi désigner une prestation sans pouvoir viser celle d'une autre
    // société — la clé étrangère de `lignes_prix_prestations` porte les deux.
    unique("prestations_id_entreprise_uk").on(t.id, t.entrepriseId),
    foreignKey({
      columns: [t.chantierId, t.entrepriseId],
      foreignColumns: [chantiers.id, chantiers.entrepriseId],
      name: "prestations_chantier_entreprise_fk",
    }).onDelete("cascade"),
  ]
);

export const materiel = pgTable(
  "materiel",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id").notNull(),
    chantierId: uuid("chantier_id").notNull(),
    libelle: text("libelle").notNull().default(""),
    ordre: integer("ordre").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("materiel_entreprise_chantier_idx").on(t.entrepriseId, t.chantierId),
    foreignKey({
      columns: [t.chantierId, t.entrepriseId],
      foreignColumns: [chantiers.id, chantiers.entrepriseId],
      name: "materiel_chantier_entreprise_fk",
    }).onDelete("cascade"),
  ]
);

// --- Fichiers : notes vocales et photos ---
// Correction v2.1 §10 : storage_key / mime_type / taille_octets / nom_original / checksum,
// jamais d'URL stockée — les URLs signées sont générées à la demande, côté serveur.

export const notesVocales = pgTable(
  "notes_vocales",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id").notNull(),
    chantierId: uuid("chantier_id").notNull(),
    // Annulable : l'audio est purgé une fois la transcription obtenue, et la
    // note vocale lui survit (docs/RGPD.md §4). NULL = enregistrement effacé.
    storageKey: text("storage_key"),
    mimeType: text("mime_type").notNull(),
    tailleOctets: integer("taille_octets").notNull(),
    nomOriginal: text("nom_original"),
    checksum: text("checksum").notNull(),
    dureeSecondes: integer("duree_secondes"),
    transcription: text("transcription"),
    audioPurgeLe: timestamp("audio_purge_le", { withTimezone: true }),
    transcriptionStatut: text("transcription_statut", {
      enum: ["non_demandee", "en_cours", "reussie", "echouee"],
    })
      .notNull()
      .default("non_demandee"),
    transcriptionErreur: text("transcription_erreur"),
    /** L'envoi qui l'a posée, identifié par le téléphone (migration 0172) :
     *  un second envoi du même son ne réécrit rien. NULL avant cette version. */
    envoiId: uuid("envoi_id"),
    /** La chaîne de cette dictée a écrit le devis (migration 0228). Remis à
     *  vide quand une dictée neuve la remplace : un devis qu'il a vidé ne
     *  relance pas sa dictée (`devisAPreparer`). */
    devisPrepareLe: timestamp("devis_prepare_le", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("notes_vocales_chantier_uk").on(t.chantierId),
    index("notes_vocales_entreprise_idx").on(t.entrepriseId),
    foreignKey({
      columns: [t.chantierId, t.entrepriseId],
      foreignColumns: [chantiers.id, chantiers.entrepriseId],
      name: "notes_vocales_chantier_entreprise_fk",
    }).onDelete("cascade"),
  ]
);

export const photos = pgTable(
  "photos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id").notNull(),
    chantierId: uuid("chantier_id").notNull(),
    storageKey: text("storage_key").notNull(),
    mimeType: text("mime_type").notNull(),
    tailleOctets: integer("taille_octets").notNull(),
    nomOriginal: text("nom_original"),
    checksum: text("checksum").notNull(),
    ordre: integer("ordre").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid("created_by").references(() => users.id),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [
    index("photos_entreprise_chantier_idx").on(t.entrepriseId, t.chantierId),
    foreignKey({
      columns: [t.chantierId, t.entrepriseId],
      foreignColumns: [chantiers.id, chantiers.entrepriseId],
      name: "photos_chantier_entreprise_fk",
    }).onDelete("cascade"),
  ]
);

// Correction v2.1 §7 : purge différée et idempotente — jamais de suppression
// immédiate d'un fichier remplacé (note vocale) tant que la transaction du
// nouvel upload n'est pas validée.
export const fichiersAPurger = pgTable("fichiers_a_purger", {
  id: uuid("id").primaryKey().defaultRandom(),
  storageKey: text("storage_key").notNull(),
  misEnFileLe: timestamp("mis_en_file_le", { withTimezone: true }).notNull().defaultNow(),
});

// --- Tarifs et lignes de prix ---

export const tarifs = pgTable(
  "tarifs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    intitule: text("intitule").notNull(),
    prix: numeric("prix", { precision: 10, scale: 2 }).notNull(), // correction v2 §4 : Decimal, jamais Float
    unite: text("unite"),
    /**
     * `devis` : né du prix qu'il a écrit sur une ligne du devis (migration
     * 0233, sa demande du 15 décembre 2026). Un devis suivant le corrige.
     * NULL : posé par lui, ou d'avant ; aucun devis ne le touche.
     */
    origine: text("origine", { enum: ["devis"] }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [index("tarifs_entreprise_deleted_idx").on(t.entrepriseId, t.deletedAt)]
);

export const lignesPrix = pgTable(
  "lignes_prix",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id").notNull(),
    chantierId: uuid("chantier_id").notNull(),
    libelle: text("libelle").notNull().default(""),
    /**
     * La mise en forme de la description (migration 0220) : des morceaux de
     * texte et leurs drapeaux, jamais du HTML. Ne s'applique que si son texte
     * redonne `libelle` (`formeDuLibelle`, `src/lib/mise-en-forme.ts`).
     */
    miseEnForme: jsonb("mise_en_forme"),
    quantite: numeric("quantite", { precision: 10, scale: 2 }).notNull().default("1"),
    prixUnitaire: numeric("prix_unitaire", { precision: 10, scale: 2 }).notNull().default("0"),
    unite: text("unite"),
    montant: numeric("montant", { precision: 10, scale: 2 }).notNull().default("0"),
    /**
     * Le travail est identifié, son prix ne l'est pas (migration 0070).
     *
     * **Ni gratuit, ni oublié.** Une ligne qu'on ne savait pas chiffrer
     * s'écrivait « 0 € » — un montant, donc une décision, là où il n'y a qu'une
     * ignorance. Tant que ce drapeau est vrai, le devis ne peut pas être
     * préparé ni envoyé (`peutPreparerLaPiece`).
     */
    aChiffrer: boolean("a_chiffrer").notNull().default(false),
    /**
     * Le taux de SA catégorie de TVA (migration 0073).
     *
     * **Nul veut dire « suit le taux du devis »**, et c'est ce qui protège
     * l'existant : toutes les lignes écrites avant restent nulles, donc pas un
     * devis émis ne change d'un centime.
     *
     * Sa règle du 1er septembre 2026 : le taux ne se pose pas ligne par ligne
     * mais par catégorie — l'écran groupe les lignes qui partagent le même
     * taux. La catégorie est donc une VUE, jamais une table : deux sources
     * auraient fini par diverger (`CLAUDE.md` §3).
     */
    tauxTva: numeric("taux_tva", { precision: 5, scale: 2 }),
    /**
     * Une ligne reprise par « Dernier devis » (migration 0106) : son prix sur
     * l'ancien devis, et le tarif du jour quand il diffère. `prixAncien` NULL
     * veut dire « pas reprise, ou retouchée à la main » : la hausse et la
     * question du tarif du jour ne la touchent pas (`src/lib/hausse-du-devis.ts`).
     */
    prixAncien: numeric("prix_ancien", { precision: 10, scale: 2 }),
    prixGrille: numeric("prix_grille", { precision: 10, scale: 2 }),
    /**
     * Une ligne de main d'œuvre (migration 0130) : « + Main d'œuvre » dans sa
     * catégorie de TVA, sa demande du 13 octobre 2026. Elle s'additionne comme
     * les autres ; le drapeau ne sert qu'à faire la somme « dont main d'œuvre
     * HT », que le libellé ne peut pas porter : il le change au doigt.
     */
    mainDoeuvre: boolean("main_doeuvre").notNull().default(false),
    /**
     * La part de main d'œuvre RÉPARTIE sur ce travail (migration 0155) : la
     * feuille « Main d'œuvre » du devis l'ajoute à son prix, et « dont main
     * d'œuvre HT » la compte. Nulle : aucune part.
     */
    partMainDoeuvre: numeric("part_main_doeuvre", { precision: 12, scale: 2 }),
    /**
     * Les jours d'homme que représente cette part (migration 0173) : sans eux,
     * le nouveau prix du jour par homme ne se reporte pas sur un devis repris.
     * Nuls quand ils ne sont pas connus (une part d'avant, un partenaire).
     */
    joursMainDoeuvre: numeric("jours_main_doeuvre", { precision: 12, scale: 6 }),
    /**
     * Les hommes de son équipe sur sa ligne de main d'œuvre (migration 0187) :
     * la feuille se rouvre sur 3 hommes × 2 jours, et non sur 2 × 3, pour les
     * mêmes 6 jour/homme. Nuls sur une ligne d'avant, un partenaire, un travail.
     */
    hommesMainDoeuvre: integer("hommes_main_doeuvre"),
    /**
     * Le prix d'achat qui a chiffré la ligne, en mots (migration 0188) :
     * « Matériaux Garnier, 8,90 € HT le sac ». Pour lui seul : jamais recopié
     * sur le devis du client. Nul dès qu'un prix est retapé à la main.
     */
    achatRetenu: text("achat_retenu"),
    /**
     * La référence de l'article (migration 0277) : recopiée du prix fournisseur
     * choisi, ou tapée dans sa case « Réf. ». Elle nomme l'article : un prix
     * retapé fait tomber `achatRetenu`, pas elle. Le devis en cases l'imprime
     * dans sa colonne « Réf. ».
     */
    reference: text("reference"),
    /**
     * Les deux bases de la main d'œuvre d'une ligne reprise (migration 0173),
     * comme `prixAncien` et `prixGrille` pour son travail : l'ancienne part,
     * et la même au prix du jour d'aujourd'hui quand il a bougé.
     */
    partAncienne: numeric("part_ancienne", { precision: 12, scale: 2 }),
    partGrille: numeric("part_grille", { precision: 12, scale: 2 }),
    /**
     * Sur la ligne d'un forfait (migration 0225) : les lignes qu'il a
     * remplacées, entières, pour que « Délier » les rende
     * (`LigneDuForfait`, `src/lib/lier-en-forfait.ts`). Nul partout ailleurs.
     */
    lignesDuForfait: jsonb("lignes_du_forfait"),
    ordre: integer("ordre").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // Permet aux leçons de prix (migration 0023) de désigner une ligne SANS
    // pouvoir viser celle d'une autre société.
    unique("lignes_prix_id_entreprise_uk").on(t.id, t.entrepriseId),
    index("lignes_prix_entreprise_chantier_idx").on(t.entrepriseId, t.chantierId),
    foreignKey({
      columns: [t.chantierId, t.entrepriseId],
      foreignColumns: [chantiers.id, chantiers.entrepriseId],
      name: "lignes_prix_chantier_entreprise_fk",
    }).onDelete("cascade"),
  ]
);

// **Quelles prestations une ligne de devis vend réellement** (migration 0069).
//
// Le lien n'existait pas : une ligne et ses prestations ne se connaissaient que
// par leur TEXTE, les libellés collés par des retours à la ligne. C'est de là
// que vient la corruption du 26 août 2026 — un montant posé sur une ligne
// portant deux travaux partait dans la case du premier mot reconnu.
//
// **La cardinalité a été inspectée, pas choisie par facilité** (`CLAUDE.md`
// §3 ; le détail est dans la migration) :
//
//   * une ligne porte **1 à N** prestations — sa règle du 7 août, « l'abattage,
//     le broyage et l'évacuation, c'est sur une ligne ». Une colonne
//     `prestation_id` sur `lignes_prix` en aurait retenu une et perdu les deux
//     autres ;
//   * une prestation appartient à **0 ou 1** ligne — le découpage range chaque
//     libellé dans un seul groupe ;
//   * la plupart des lignes n'en portent **aucune** : une ligne à la main, une
//     ligne dictée dans le devis, une ligne née d'un tarif.
//
// L'unicité vient du CODE et non d'une décision du patron : rien ne dit qu'un
// travail ne pourrait pas se vendre sur deux lignes. On encode ce que
// l'application fait, et retirer une unicité est une migration d'une ligne —
// l'inverse ne l'est pas.
export const lignesPrixPrestations = pgTable(
  "lignes_prix_prestations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id").notNull(),
    lignePrixId: uuid("ligne_prix_id").notNull(),
    prestationId: uuid("prestation_id").notNull(),
    /** L'ordre des prestations DANS la ligne — celui de la dictée, celui qu'il relit. */
    ordre: integer("ordre").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("lignes_prix_prestations_ligne_idx").on(t.entrepriseId, t.lignePrixId, t.ordre),
    unique("lignes_prix_prestations_une_seule_ligne").on(t.prestationId, t.entrepriseId),
    foreignKey({
      columns: [t.lignePrixId, t.entrepriseId],
      foreignColumns: [lignesPrix.id, lignesPrix.entrepriseId],
      name: "lignes_prix_prestations_ligne_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [t.prestationId, t.entrepriseId],
      foreignColumns: [prestations.id, prestations.entrepriseId],
      name: "lignes_prix_prestations_prestation_fk",
    }).onDelete("cascade"),
  ]
);


// --- Devis : versionné, instantané immuable après envoi (correction v2 §5, v2.1 §5/6) ---

// La mémoire des corrections du patron (migration 0023) : ce qu'il a RETENU
// comme prix, rapproché par une signature de métier (`src/lib/lecons-prix.ts`).
// Distincte d'`historique_prix`, qui s'appuie sur le catalogue partagé et ne
// sait pas distinguer un abattage au pied d'un démontage avec rétention.
export const leconsPrix = pgTable(
  "lecons_prix",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    lignePrixId: uuid("ligne_prix_id").notNull(),
    /** Clé de rapprochement V1 : `abattage|retention|d70`. **Déjà stockée** — jamais réécrite. */
    signature: text("signature").notNull(),
    /**
     * Clé V2, construite depuis les colonnes structurées (migration 0070).
     *
     * NULL sur les leçons d'avant : leur libellé fait alors foi, relu par le
     * mécanisme historique. Réécrire leur clé les rendrait introuvables.
     */
    signatureV2: text("signature_v2"),
    /** Ce que la leçon portait vraiment — de quoi calibrer plus tard sur ses vrais devis. */
    espece: text("espece"),
    quantite: numeric("quantite", { precision: 10, scale: 2 }),
    unite: text("unite"),
    libelle: text("libelle").notNull(),
    prix: numeric("prix", { precision: 10, scale: 2 }).notNull(),
    chantierId: uuid("chantier_id").notNull(),
    constateLe: timestamp("constate_le", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("lecons_prix_ligne_uk").on(t.lignePrixId),
    index("lecons_prix_recherche_idx").on(t.entrepriseId, t.signature, t.constateLe),
    index("lecons_prix_signature_v2_idx").on(t.entrepriseId, t.signatureV2, t.constateLe),
    foreignKey({
      columns: [t.lignePrixId, t.entrepriseId],
      foreignColumns: [lignesPrix.id, lignesPrix.entrepriseId],
      name: "lecons_prix_ligne_entreprise_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [t.chantierId, t.entrepriseId],
      foreignColumns: [chantiers.id, chantiers.entrepriseId],
      name: "lecons_prix_chantier_entreprise_fk",
    }).onDelete("cascade"),
  ]
);

export const devis = pgTable(
  "devis",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id").notNull(),
    chantierId: uuid("chantier_id").notNull(),

    numeroCommercial: text("numero_commercial").notNull(), // stable à travers les versions
    numeroVersion: integer("numero_version").notNull(),

    statut: text("statut", { enum: ["brouillon", "envoye"] }).notNull().default("brouillon"),

    // Instantané figé (correction v2.1 §5) — copié au moment de la génération.
    entrepriseNom: text("entreprise_nom").notNull(),
    entrepriseAdresse: text("entreprise_adresse"),
    entrepriseSiret: text("entreprise_siret"),
    /** La mention du répertoire des métiers, figée comme le SIRET (migration 0128). */
    entrepriseNumeroRm: text("entreprise_numero_rm"),
    /** Le numéro de TVA de l'artisan, figé comme sur la facture (migration 0127). */
    entrepriseNumeroTva: text("entreprise_numero_tva"),
    entrepriseEmail: text("entreprise_email"),
    entrepriseTelephone: text("entreprise_telephone"),
    entrepriseIban: text("entreprise_iban"),
    /**
     * Les trois mentions légales, et leur emplacement (migration 0072) —
     * recopiées comme le reste de l'identité. Nulles pour les devis
     * antérieurs à la migration : rien de plus ne s'imprime.
     */
    entrepriseFormeJuridique: text("entreprise_forme_juridique"),
    entrepriseCapitalSocial: numeric("entreprise_capital_social", { precision: 12, scale: 2 }),
    entrepriseVilleRcs: text("entreprise_ville_rcs"),
    entrepriseMentionsLegalesPosition: text("entreprise_mentions_legales_position", {
      enum: ["sous_nom", "bas", "aucune"],
    }),
    /**
     * Le régime de TVA au jour du devis (migration 0118), comme sur la facture
     * (0039). En franchise, la mention de l'article 293 B s'imprime au pied ;
     * nul sur les devis d'avant, qui se lisent à leur taux (`sousFranchise`).
     */
    entrepriseRegimeTva: text("entreprise_regime_tva", { enum: ["assujettie", "franchise"] }),
    /**
     * La décennale et le médiateur AU JOUR DU DOCUMENT (migration 0094).
     *
     * Figés comme le SIRET, et pour une raison qui compte davantage : un numéro
     * de contrat d'assurance change, et c'est cette pièce-là qui prouve la
     * couverture au moment du chantier. Les lire en direct réécrirait le passé.
     *
     * Nuls sur tout ce qui existait avant : rien de plus ne s'imprime.
     */
    entrepriseAssureurDecennale: text("entreprise_assureur_decennale"),
    // Figées avec l'assureur (migration 0121) : c'est l'attestation du jour de
    // la pièce qui prouve la couverture du chantier.
    entrepriseAdresseAssureurDecennale: text("entreprise_adresse_assureur_decennale"),
    entrepriseAttestationDecennaleCle: text("entreprise_attestation_decennale_cle"),
    entrepriseAttestationDecennaleMime: text("entreprise_attestation_decennale_mime"),
    entrepriseContratDecennale: text("entreprise_contrat_decennale"),
    entrepriseCouvertureDecennale: text("entreprise_couverture_decennale"),
    entrepriseMediateurNom: text("entreprise_mediateur_nom"),
    entrepriseMediateurCoordonnees: text("entreprise_mediateur_coordonnees"),

    clientNom: text("client_nom"),
    // Recopiée comme le nom : un document dit comment on s'adressait à son
    // destinataire LE JOUR OÙ il a été établi. Corriger une fiche client ne
    // doit pas réécrire un devis déjà parti (migration 0038).
    clientCivilite: text("client_civilite", { enum: ["mr", "mme", "entreprise", "public"] }),
    /** Le SIRET d'une entreprise cliente, figé comme son nom (migration 0119). */
    clientSiret: text("client_siret"),
    /**
     * Le devis en sous-traitance, sans TVA (migration 0119), et le numéro du
     * donneur d'ordre, figés au jour du devis. Les taux de ses lignes sont
     * déjà à zéro : l'état vit sur le chantier (`chantiers.autoliquidation`).
     */
    autoliquidation: boolean("autoliquidation").notNull().default(false),
    /**
     * La case « Services à la personne » (migration 0178), une pour tout le
     * devis. Cochée, le logo et la mention s'impriment, si l'entreprise est
     * déclarée et le client particulier (`caseRetenue`). La facture la reprend.
     */
    servicesALaPersonne: boolean("services_a_la_personne").notNull().default(false),
    clientNumeroTva: text("client_numero_tva"),
    clientAdresse: text("client_adresse"),
    clientTelephone: text("client_telephone"),
    clientEmail: text("client_email"),

    adresseChantier: text("adresse_chantier"),

    dateEmission: date("date_emission").notNull(),
    dateValidite: date("date_validite"),
    /**
     * La durée de validité RECOPIÉE au jour de la création (migration 0040).
     *
     * Lire le réglage au moment de composer le PDF ferait changer la durée
     * d'engagement d'un devis déjà envoyé, simplement parce que l'artisan a
     * corrigé ses réglages entre-temps — pendant que le client a une autre
     * feuille sous les yeux (`ARCHITECTURE.md` §102).
     */
    validiteJours: integer("validite_jours"),
    /**
     * Les cinq autres conditions, RECOPIÉES elles aussi (migration 0064).
     *
     * Elles ne parvenaient nulle part avant le 25 août 2026 : six réglages se
     * saisissaient, un seul atteignait le document. C'est lui qui l'a vu —
     * *« les autres qui sont en ON doivent-ils être visibles sur le devis ? car
     * je ne vois rien »*.
     *
     * Figées pour la même raison que la validité juste au-dessus : corriger un
     * réglage ne doit pas réécrire les conditions d'un devis déjà parti. `null`
     * veut dire « rien ne s'imprime », donc les devis d'avant la 0064 sortent
     * identiques à eux-mêmes.
     */
    acomptePourcent: numeric("acompte_pourcent", { precision: 5, scale: 2 }),
    delaiPaiementJours: integer("delai_paiement_jours"),
    moyensPaiement: text("moyens_paiement"),
    rappelerPenalites: boolean("rappeler_penalites").notNull().default(false),
    textePied: text("texte_pied"),
    /** Figées à la création comme les cinq autres (migration 0090) ; `null` = le texte d'origine. */
    conditionsGenerales: text("conditions_generales"),
    conditionsPaiement: text("conditions_paiement"),
    /**
     * « dont main d'œuvre HT » — la lecture B du 12 septembre 2026 (migration
     * 0090). Déjà comprise dans les lignes : elle se NOMME sous le total HT,
     * elle ne change aucun total. `null` = pas de ligne.
     */
    mainDoeuvreHt: numeric("main_doeuvre_ht", { precision: 12, scale: 2 }),
    /**
     * Un titre, s'il en veut un (migration 0092) : « Aménagement du jardin ».
     * Jamais d'office ; vide, rien ne s'imprime. Recopié sur la facture.
     */
    titre: text("titre"),
    devise: char("devise", { length: 3 }).notNull().default("EUR"),

    // TVA — correction v2.1 §4
    tauxTva: numeric("taux_tva", { precision: 5, scale: 2 }).notNull().default("20.00"),
    /**
     * **`totalHt` est le montant APRÈS réduction** (migration 0048).
     *
     * Tout ce qui le lit — relevé de TVA, export comptable, exigibilité, suivi
     * des paiements — y cherche ce qui est DÛ. Y laisser le prix plein aurait
     * fait déclarer de la TVA sur de l'argent que le client ne paie pas.
     * Le prix plein vaut `totalHt + reductionMontant`.
     */
    totalHt: numeric("total_ht", { precision: 10, scale: 2 }).notNull(),
    totalTva: numeric("total_tva", { precision: 10, scale: 2 }).notNull(),
    totalTtc: numeric("total_ttc", { precision: 10, scale: 2 }).notNull(),

    /**
     * Le prix accordé au client — son geste commercial (`reduction-devis.ts`).
     *
     * `null` : aucune réduction, et le document n'écrit rien. Les deux colonnes
     * vont ensemble ou pas du tout, la base y veille.
     */
    reductionPourcent: numeric("reduction_pourcent", { precision: 5, scale: 2 }),
    reductionMontant: numeric("reduction_montant", { precision: 10, scale: 2 }),

    pdfStorageKey: text("pdf_storage_key"),
    pdfChecksum: text("pdf_checksum"),
    /**
     * Les sauts de page qu'il a posés dans l'aperçu (migration 0164) :
     * `ligne:<id de la ligne de prix>`, `totaux`, `notes`, `modalites`. Ils
     * partent avec le devis envoyé et passent à la version suivante.
     */
    sautsDePage: jsonb("sauts_de_page").$type<string[]>().notNull().default([]),
    // Combien d'espaces devant chaque élément (sa réponse du 4 novembre 2026).
    espacesDePage: jsonb("espaces_de_page").$type<Record<string, number>>().notNull().default({}),

    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid("created_by").references(() => users.id),
    envoyeLe: timestamp("envoye_le", { withTimezone: true }),
  },
  (t) => [
    unique("devis_id_entreprise_uk").on(t.id, t.entrepriseId), // pour la FK composite de lignes_devis
    unique("devis_chantier_version_uk").on(t.chantierId, t.numeroVersion),
    unique("devis_entreprise_numero_version_uk").on(t.entrepriseId, t.numeroCommercial, t.numeroVersion),
    index("devis_entreprise_statut_idx").on(t.entrepriseId, t.statut),
    foreignKey({
      columns: [t.chantierId, t.entrepriseId],
      foreignColumns: [chantiers.id, chantiers.entrepriseId],
      name: "devis_chantier_entreprise_fk",
    }).onDelete("restrict"), // un chantier ne se supprime pas silencieusement sous un devis envoyé
  ]
);

export const lignesDevis = pgTable(
  "lignes_devis",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id").notNull(),
    devisId: uuid("devis_id").notNull(),
    libelle: text("libelle").notNull(),
    /**
     * La mise en forme de la description (migration 0220) : des morceaux de
     * texte et leurs drapeaux, jamais du HTML. Ne s'applique que si son texte
     * redonne `libelle` (`formeDuLibelle`, `src/lib/mise-en-forme.ts`).
     */
    miseEnForme: jsonb("mise_en_forme"),
    quantite: numeric("quantite", { precision: 10, scale: 2 }).notNull().default("1"),
    prixUnitaire: numeric("prix_unitaire", { precision: 10, scale: 2 }).notNull(),
    montant: numeric("montant", { precision: 10, scale: 2 }).notNull(),
    /** « 800 × 17,50 € » ne dit pas 800 de quoi sans elle (migration 0070). */
    unite: text("unite"),
    /** La référence de l'article, descendue de la ligne de prix (migration 0277). */
    reference: text("reference"),
    /**
     * Le document sait lui-même qu'il n'est pas complet (migration 0070).
     *
     * Sans cette copie, le contrôle avant envoi devrait relire les lignes de
     * prix — qui ont pu bouger depuis que le devis a été préparé.
     */
    aChiffrer: boolean("a_chiffrer").notNull().default(false),
    /**
     * Le taux de sa catégorie, recopié de la ligne de prix (migration 0073).
     *
     * Recopié, et non relu : un document garde ce qu'il portait le jour de son
     * émission — même règle que l'identité de l'entreprise ou la durée de
     * validité. Nul sur les devis d'avant : ils suivent `devis.tauxTva`.
     */
    tauxTva: numeric("taux_tva", { precision: 5, scale: 2 }),
    /** Recopié de la ligne de prix (migration 0130), comme le taux. */
    mainDoeuvre: boolean("main_doeuvre").notNull().default(false),
    /** Recopiée de la ligne de prix (migration 0155), comme le drapeau. */
    partMainDoeuvre: numeric("part_main_doeuvre", { precision: 12, scale: 2 }),
    /**
     * La ligne de prix du chantier d'où elle vient (migration 0164). C'est elle
     * qu'un saut de page désigne : la ligne du devis est réécrite à chaque
     * modification, celle du chantier reste. Nulle sur les devis d'avant.
     */
    lignePrixId: uuid("ligne_prix_id"),
    ordre: integer("ordre").notNull().default(0),
  },
  (t) => [
    index("lignes_devis_devis_idx").on(t.devisId),
    foreignKey({
      columns: [t.devisId, t.entrepriseId],
      foreignColumns: [devis.id, devis.entrepriseId],
      name: "lignes_devis_devis_entreprise_fk",
    }).onDelete("cascade"),
  ]
);

/**
 * Les acomptes d'un devis — une ligne des totaux par acompte (migration 0088).
 *
 * Sa demande du 12 septembre 2026, planche `appli/l-acompte-sur-le-devis.html`
 * (la B) : posé d'office avec le taux des Réglages, un deuxième à mi-parcours,
 * un troisième à l'avancement. **Le taux est CUMULÉ** — « 50 » au rang 2 veut
 * dire qu'à mi-parcours la moitié du devis est réglée ; ce qui tombe ce jour-là
 * se calcule (`src/lib/acomptes-devis.ts`), jamais stocké.
 *
 * **`devis.acomptePourcent` reste à côté, et ce n'est pas un doublon :** c'est
 * le réglage recopié, la phrase des notes et conditions — qui reste imprimée
 * quand la ligne des totaux est retirée (*« quoi qu'il arrive »*).
 */
export const acomptesDevis = pgTable(
  "acomptes_devis",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    devisId: uuid("devis_id")
      .notNull()
      .references(() => devis.id, { onDelete: "cascade" }),
    /** 1 à la signature, 2 à mi-parcours, 3 à l'avancement ; au-delà, son mot (migration 0239). */
    rang: smallint("rang").notNull(),
    tauxCumule: numeric("taux_cumule", { precision: 5, scale: 2 }).notNull(),
    /** Le moment qu'il a écrit, d'office au-delà du troisième (`momentAcompte`). */
    moment: text("moment"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("acomptes_devis_unique").on(t.devisId, t.rang)]
);

// --- Catalogue intelligent (lot IA-05) ---------------------------------
// Base de connaissance métier PARTAGÉE entre toutes les sociétés (aucune
// colonne entreprise_id, aucune RLS ici : ce sont des données de référence,
// pas des données propres à une société). Seul l'historique de prix
// ci-dessous reste scopé par entreprise.

export const cataloguePrestations = pgTable(
  "catalogue_prestations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    nomCanonique: text("nom_canonique").notNull(),
    variantes: text("variantes").array().notNull().default(sql`'{}'::text[]`),
    synonymes: text("synonymes").array().notNull().default(sql`'{}'::text[]`),
    description: text("description"),
    categorie: text("categorie"),
    unite: text("unite"),
    actif: boolean("actif").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("catalogue_prestations_nom_unique").on(t.nomCanonique)]
);

export const catalogueMateriels = pgTable(
  "catalogue_materiels",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    nomCanonique: text("nom_canonique").notNull(),
    variantes: text("variantes").array().notNull().default(sql`'{}'::text[]`),
    categorie: text("categorie"),
    unite: text("unite"),
    actif: boolean("actif").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("catalogue_materiels_nom_unique").on(t.nomCanonique)]
);

// --- Ses mots à lui, par-dessus le vocabulaire commun (migration 0052) ---
//
// **Sa demande du 17 août 2026** : *« On peut rien modifier rajouter »*, sur
// l'écran du catalogue. Le catalogue étant partagé, ses mots ne peuvent pas y
// entrer — ils vivent ici, isolés par RLS, et se superposent au commun à la
// lecture ET à la recherche. Le récit complet est en tête de la migration et
// dans `src/lib/mots-catalogue.ts`.
//
// Quatre formes dans une seule table : un mot sur une prestation d'Atlas, un
// mot sur un matériel d'Atlas, son entrée à lui (aucun renvoi), un mot sur son
// entrée à lui (`parentId`).
export const motsCatalogue = pgTable(
  "mots_catalogue",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    famille: text("famille", { enum: ["prestation", "materiel"] }).notNull(),
    /** Le mot ajouté — ou le nom de son entrée à lui quand rien n'est ancré. */
    mot: text("mot").notNull(),
    prestationId: uuid("prestation_id").references(() => cataloguePrestations.id, { onDelete: "cascade" }),
    materielId: uuid("materiel_id").references(() => catalogueMateriels.id, { onDelete: "cascade" }),
    parentId: uuid("parent_id").references((): AnyPgColumn => motsCatalogue.id, { onDelete: "cascade" }),
    /**
     * Un mot qu'Atlas a proposé et qu'il a refusé (migration 0053).
     *
     * Il reste en base pour ne PLUS être proposé : une proposition qui revient
     * après un « non » n'est plus une proposition. Il ne s'affiche pas et ne se
     * cherche pas ; l'écrire à la main le relève.
     */
    refuse: boolean("refuse").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("mots_catalogue_entreprise_idx").on(t.entrepriseId, t.famille)]
);

// Historique de prix — scopé par entreprise (RLS), jamais mélangé entre
// sociétés, jamais écrasé (une nouvelle ligne à chaque prix constaté).
export const historiquePrix = pgTable(
  "historique_prix",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    prestationId: uuid("prestation_id").references(() => cataloguePrestations.id, { onDelete: "set null" }),
    prix: numeric("prix", { precision: 10, scale: 2 }).notNull(),
    origine: text("origine", { enum: ["devis", "manuel", "import"] })
      .notNull()
      .default("manuel"),
    devisIdOrigine: uuid("devis_id_origine"),
    constateLe: timestamp("constate_le", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("historique_prix_entreprise_prestation_idx").on(t.entrepriseId, t.prestationId)]
);

// --- Paramètres de chiffrage (lot IA-06) --------------------------------
// Un seul jeu de paramètres par entreprise (comme entreprise_compteurs) —
// jamais mélangés entre sociétés. Valeurs par défaut raisonnables tant que le
// patron ne les a pas ajustées.
export const parametresChiffrage = pgTable("parametres_chiffrage", {
  entrepriseId: uuid("entreprise_id")
    .primaryKey()
    .references(() => entreprises.id, { onDelete: "cascade" }),
  coutJournalierOuvrier: numeric("cout_journalier_ouvrier", { precision: 10, scale: 2 }).notNull().default("200.00"),
  coutJournalierChefEquipe: numeric("cout_journalier_chef_equipe", { precision: 10, scale: 2 })
    .notNull()
    .default("280.00"),
  coutDeplacement: numeric("cout_deplacement", { precision: 10, scale: 2 }).notNull().default("35.00"),
  margeCiblePourcent: numeric("marge_cible_pourcent", { precision: 5, scale: 2 }).notNull().default("20.00"),
  tauxTvaDefaut: numeric("taux_tva_defaut", { precision: 5, scale: 2 }).notNull().default("20.00"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// --- Base documentaire (lot IA-07) --------------------------------------
// Couche indépendante des providers LLM : ingestion + indexation de fragments
// texte, réutilisable par de futurs outils/assistants (IA-08 et au-delà).
// Toujours scopée par entreprise (RLS) — un document ne doit jamais être
// retrouvable par une autre société.

export const documents = pgTable(
  "documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    chantierId: uuid("chantier_id"),
    typeDocument: text("type_document", {
      enum: ["devis", "transcription", "photo", "note", "autre"],
    }).notNull(),
    titre: text("titre").notNull(),
    sourceReferenceId: uuid("source_reference_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("documents_entreprise_chantier_idx").on(t.entrepriseId, t.chantierId)]
);

export const fragmentsDocuments = pgTable(
  "fragments_documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    documentId: uuid("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),
    contenu: text("contenu").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("fragments_documents_entreprise_document_idx").on(t.entrepriseId, t.documentId)]
);

// --- Propositions IA (remédiation) ---------------------------------------
// Identité serveur stable pour chaque proposition générée par l'assistant.
// Le client ne renvoie jamais de montant/libellé à la confirmation : il ne
// renvoie que des identifiants de propositions déjà stockées côté serveur.
// Le passage 'proposee' -> 'appliquee' est la seule transition permise et sert
// de verrou d'idempotence (claim atomique via UPDATE ... WHERE statut =
// 'proposee' ... RETURNING).
// Brouillon d'informations structurées issu de la dictée — jamais une donnée
// métier. Reste séparé des prestations/materiel validés tant que le patron ne
// l'a pas confirmé, et de la transcription d'origine, qui vit dans
// notes_vocales et demeure consultable telle quelle.
export const brouillonsInformations = pgTable(
  "brouillons_informations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    chantierId: uuid("chantier_id").notNull(),
    contenu: jsonb("contenu").notNull(),
    statut: text("statut", { enum: ["brouillon", "confirme"] })
      .notNull()
      .default("brouillon"),
    modifieParHumain: boolean("modifie_par_humain").notNull().default(false),
    // Comprise par un modèle, ou recopiée mot à mot faute de fournisseur
    // exploitable. Persistée pour que la mention affichée au patron survive au
    // rechargement — sinon il relit une recopie en la croyant analysée.
    lecture: text("lecture", { enum: ["modele", "litterale"] })
      .notNull()
      .default("modele"),
    sourceTranscription: text("source_transcription"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    confirmeAt: timestamp("confirme_at", { withTimezone: true }),
  },
  (t) => [
    unique("brouillons_informations_chantier_uk").on(t.chantierId),
    index("brouillons_informations_entreprise_idx").on(t.entrepriseId),
    foreignKey({
      columns: [t.chantierId, t.entrepriseId],
      foreignColumns: [chantiers.id, chantiers.entrepriseId],
      name: "brouillons_informations_chantier_entreprise_fk",
    }).onDelete("cascade"),
  ]
);

// Ce que le patron a répondu quand l'agent l'a arrêté avant de chiffrer
// (migration 0022). Table distincte du brouillon **à dessein** : le brouillon
// se régénère à chaque relecture de la dictée, ces réponses-là ne viennent pas
// de la dictée mais de lui, et les y ranger reviendrait à le questionner deux
// fois sur le même arbre.
export const precisionsChantier = pgTable(
  "precisions_chantier",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    chantierId: uuid("chantier_id").notNull(),
    /** Identifiant stable de la question — `abattage.technique#1`. */
    sujet: text("sujet").notNull(),
    libellePrestation: text("libelle_prestation").notNull(),
    valeur: text("valeur").notNull(),
    /** Figé à la réponse : un devis émis ne doit pas changer de texte. */
    lisible: text("lisible").notNull(),
    responduAt: timestamp("repondu_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("precisions_chantier_uk").on(t.chantierId, t.sujet),
    index("precisions_chantier_entreprise_chantier_idx").on(t.entrepriseId, t.chantierId),
    foreignKey({
      columns: [t.chantierId, t.entrepriseId],
      foreignColumns: [chantiers.id, chantiers.entrepriseId],
      name: "precisions_chantier_chantier_entreprise_fk",
    }).onDelete("cascade"),
  ]
);

export const propositionsIa = pgTable(
  "propositions_ia",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    /**
     * Le chantier concerné — **`null` quand le geste n'en concerne aucun**
     * (migration 0067) : créer un chantier, régler un tarif, corriger un
     * client depuis n'importe quel écran.
     *
     * Ce n'est pas un relâchement du cloisonnement : c'est `entrepriseId` que
     * la RLS regarde, et il reste obligatoire.
     */
    chantierId: uuid("chantier_id"),
    type: text("type").notNull(),
    description: text("description").notNull(),
    donnees: jsonb("donnees").notNull(),
    statut: text("statut", { enum: ["proposee", "appliquee", "expiree"] })
      .notNull()
      .default("proposee"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    appliqueeAt: timestamp("appliquee_at", { withTimezone: true }),
  },
  (t) => [index("propositions_ia_entreprise_chantier_idx").on(t.entrepriseId, t.chantierId)]
);

/**
 * Le fil de l'assistant, pour qu'il survive au rechargement (migration 0069).
 *
 * **Un fil par UTILISATEUR.** La RLS isole les entreprises ; deux associés de la
 * même entreprise ne partagent pas leurs conversations, et c'est
 * `utilisateurId` qui le tient — filtré dans le dépôt, faute d'un
 * `app.utilisateur_id` posé par `withEntreprise`.
 *
 * **Un fil unique, pas un par chantier.** `chantierId` note l'écran d'où le
 * message est parti, il ne coupe pas le fil : il passe d'un chantier à l'autre
 * en parlant.
 */
export const messagesAssistant = pgTable(
  "messages_assistant",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    utilisateurId: uuid("utilisateur_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    chantierId: uuid("chantier_id"),
    role: text("role", { enum: ["user", "assistant"] }).notNull(),
    contenu: text("contenu").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    /**
     * **C'est LUI qui ordonne le fil, pas la date.** `now()` rend l'instant de
     * début de transaction : la question et sa réponse, écrites ensemble,
     * portent la même date à la microseconde près, et le classement retombait
     * sur un UUID tiré au hasard — la réponse passait devant la question une
     * fois sur deux.
     */
    rang: bigserial("rang", { mode: "number" }).notNull(),
  },
  (t) => [index("messages_assistant_fil_idx").on(t.entrepriseId, t.utilisateurId, t.rang)]
);

/**
 * Les rappels acquittés d'un « J'ai vu » (migration 0071).
 *
 * **Sa demande du 30 août 2026 :** *« pour chaque notification je dois pouvoir
 * cliquer sur vu pour les faire disparaître »*. Un rappel n'était calculé qu'à
 * la lecture : il n'avait aucun endroit où poser un acquittement, et le masquer
 * à l'écran ne survivait pas au rechargement.
 *
 * **« Vu » fait taire, il n'efface pas.** Le rappel revient au bout du délai
 * réglé pour son genre si la situation n'a pas bougé. Un rappel effacé pour
 * toujours ferait précisément ce que ces rappels existent pour éviter : perdre
 * un chantier de vue. Pour ne plus jamais le voir, l'interrupteur est dans
 * « Réglages › Notifications ».
 *
 * **La facture impayée n'est pas ici :** elle garde son propre moteur de
 * silence (`chantiers.rappelFactureRepousseLe`, migration 0051). Deux endroits
 * pour une même idée finissent par se contredire.
 */
export const rappelsVus = pgTable(
  "rappels_vus",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    // La cible de ces trois genres est toujours un chantier : la clé étrangère
    // fait le ménage quand il disparaît pour de bon.
    chantierId: uuid("chantier_id")
      .notNull()
      .references(() => chantiers.id, { onDelete: "cascade" }),
    genre: text("genre", {
      enum: ["chantier-sans-devis", "devis-sans-reponse", "chantier-non-facture", "retour-pas-recu"],
    }).notNull(),
    vuLe: timestamp("vu_le", { withTimezone: true }).notNull().defaultNow(),
  },
  // Un seul acquittement par rappel : deux lignes donneraient deux dates de
  // réveil, et la plus ancienne le ferait revenir alors qu'il vient d'être vu.
  (t) => [unique("rappels_vus_cible_idx").on(t.entrepriseId, t.genre, t.chantierId)]
);

/**
 * Les appareils qui reçoivent les notifications de Cause (migration 0223).
 * Une ligne par appareil qui a dit oui : l'adresse de son service (Apple,
 * Google…) et les deux clés que son navigateur a rendues en s'abonnant.
 */
export const abonnementsNotifications = pgTable(
  "abonnements_notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    utilisateurId: uuid("utilisateur_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    endpoint: text("endpoint").notNull(),
    cleP256dh: text("cle_p256dh").notNull(),
    cleAuth: text("cle_auth").notNull(),
    creeLe: timestamp("cree_le", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("abonnements_notifications_appareil_unique").on(t.entrepriseId, t.endpoint)]
);

/** La mémoire de la tournée des rappels : ce qui a déjà sonné (migration 0223). */
export const notificationsPoussees = pgTable(
  "notifications_poussees",
  {
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    cle: text("cle").notNull(),
    pousseeLe: timestamp("poussee_le", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.entrepriseId, t.cle] })]
);

// --- Documents légaux et preuve de leur acceptation (voir docs/RGPD.md §8) ---

// Une version publiée est immuable : corriger un texte, c'est publier une
// nouvelle version. Les acceptations déjà recueillies continuent ainsi de
// désigner exactement ce qui a été accepté.
export const documentsLegaux = pgTable(
  "documents_legaux",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    type: text("type", { enum: ["cgu", "sous_traitance", "confidentialite"] }).notNull(),
    version: text("version").notNull(),
    titre: text("titre").notNull(),
    contenu: text("contenu").notNull(),
    // SHA-256 hexadécimal du contenu, calculée à la publication.
    empreinte: char("empreinte", { length: 64 }).notNull(),
    acceptationRequise: boolean("acceptation_requise").notNull().default(true),
    publieAt: timestamp("publie_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("documents_legaux_type_version_uk").on(t.type, t.version),
    index("documents_legaux_type_publie_idx").on(t.type, t.publieAt),
  ]
);

// Le préavis de l'article 15, une fois parti (migration 0213) : une ligne par
// patron et par version, posée seulement sur un e-mail réellement envoyé.
export const preavisDocuments = pgTable(
  "preavis_documents",
  {
    utilisateurId: uuid("utilisateur_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    documentId: uuid("document_id")
      .notNull()
      .references(() => documentsLegaux.id, { onDelete: "restrict" }),
    envoyeLe: timestamp("envoye_le", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.utilisateurId, t.documentId] })]
);

// La preuve, au sens de docs/RGPD.md §8 condition 3. Sans elle, une case cochée
// est invérifiable le jour exact où elle compte.
export const acceptationsDocuments = pgTable(
  "acceptations_documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    utilisateurId: uuid("utilisateur_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    documentId: uuid("document_id")
      .notNull()
      .references(() => documentsLegaux.id, { onDelete: "restrict" }),
    accepteAt: timestamp("accepte_at", { withTimezone: true }).notNull().defaultNow(),
    adresseIp: text("adresse_ip"),
    agentUtilisateur: text("agent_utilisateur"),
    // La phrase affichée au-dessus du bouton « Accepter » (migration 0134).
    // NULL pour les acceptations données par des cases, avant elle.
    formuleAcceptee: text("formule_acceptee"),
  },
  (t) => [
    unique("acceptations_documents_uk").on(t.utilisateurId, t.documentId),
    index("acceptations_documents_utilisateur_idx").on(t.utilisateurId),
  ]
);

// --- Vérification de l'adresse e-mail d'un compte créé par la porte ---

// **Une ligne = un compte en attente.** C'est sa présence qui ferme la porte,
// pas `users.emailVerified` vide : les comptes déjà là n'en ont pas, et rien ne
// change pour eux. Elle s'efface quand le code est entré (migration 0091).
export const codesVerificationEmail = pgTable("codes_verification_email", {
  utilisateurId: uuid("utilisateur_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  // HMAC du code, jamais le code : voir `src/lib/code-verification.ts`.
  empreinte: text("empreinte").notNull(),
  expireLe: timestamp("expire_le", { withTimezone: true }).notNull(),
  essais: integer("essais").notNull().default(0),
  envois: integer("envois").notNull().default(1),
  dernierEnvoi: timestamp("dernier_envoi", { withTimezone: true }).notNull().defaultNow(),
  creeLe: timestamp("cree_le", { withTimezone: true }).notNull().defaultNow(),
});

// Mot de passe oublié (migration 0100) : mêmes colonnes et mêmes règles que
// `codes_verification_email`, mais une ligne ici ne ferme aucune porte. Le
// code juste donne un jeton, qui sert une fois à poser le nouveau mot de passe.
export const codesMotDePasse = pgTable("codes_mot_de_passe", {
  utilisateurId: uuid("utilisateur_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  empreinte: text("empreinte").notNull(),
  expireLe: timestamp("expire_le", { withTimezone: true }).notNull(),
  essais: integer("essais").notNull().default(0),
  envois: integer("envois").notNull().default(1),
  dernierEnvoi: timestamp("dernier_envoi", { withTimezone: true }).notNull().defaultNow(),
  creeLe: timestamp("cree_le", { withTimezone: true }).notNull().defaultNow(),
  jetonEmpreinte: text("jeton_empreinte"),
  jetonExpireLe: timestamp("jeton_expire_le", { withTimezone: true }),
});

// --- La double vérification (migration 0125, `src/lib/double-verification.ts`) ---
// Quatre tables liées à une PERSONNE : le contexte est `app.utilisateur_id`.
export const doubleVerification = pgTable("double_verification", {
  utilisateurId: uuid("utilisateur_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  // Chiffré au repos, jamais en clair : `src/server/secret-au-repos.ts`.
  secretChiffre: text("secret_chiffre").notNull(),
  // Vide tant que l'artisan n'a pas tapé un premier code juste : la porte n'est
  // fermée qu'une fois son appli prouvée.
  activeLe: timestamp("active_le", { withTimezone: true }),
  dernierPas: bigint("dernier_pas", { mode: "number" }),
  creeLe: timestamp("cree_le", { withTimezone: true }).notNull().defaultNow(),
});

export const codesSecours = pgTable("codes_secours", {
  id: uuid("id").primaryKey().defaultRandom(),
  utilisateurId: uuid("utilisateur_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  empreinte: text("empreinte").notNull(),
  utiliseLe: timestamp("utilise_le", { withTimezone: true }),
  creeLe: timestamp("cree_le", { withTimezone: true }).notNull().defaultNow(),
});

export const appareilsRetenus = pgTable("appareils_retenus", {
  id: uuid("id").primaryKey().defaultRandom(),
  utilisateurId: uuid("utilisateur_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  empreinte: text("empreinte").notNull().unique(),
  expireLe: timestamp("expire_le", { withTimezone: true }).notNull(),
  creeLe: timestamp("cree_le", { withTimezone: true }).notNull().defaultNow(),
});

export const connexionsEnAttente = pgTable("connexions_en_attente", {
  id: uuid("id").primaryKey().defaultRandom(),
  utilisateurId: uuid("utilisateur_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  empreinte: text("empreinte").notNull().unique(),
  expireLe: timestamp("expire_le", { withTimezone: true }).notNull(),
  essais: integer("essais").notNull().default(0),
  creeLe: timestamp("cree_le", { withTimezone: true }).notNull().defaultNow(),
});

// --- Envoi du devis au client et réponse (voir docs/AGENT.md §2.1 à §2.3) ---

// Une ligne par ENVOI, jamais par devis : un devis refusé puis corrigé et
// renvoyé donne un nouvel envoi, avec un nouveau jeton. L'ancien reste comme
// trace de ce qui avait été proposé — un refus est une information de
// négociation, il ne s'efface pas.
export const envoisDevis = pgTable(
  "envois_devis",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    chantierId: uuid("chantier_id").notNull(),
    devisId: uuid("devis_id").notNull(),

    // Seule clé d'accès à la page publique : imprévisible, jamais dérivée d'un
    // identifiant existant.
    jeton: text("jeton").notNull(),
    expireAt: timestamp("expire_at", { withTimezone: true }).notNull(),
    canal: text("canal", { enum: CANAUX }).notNull(),
    datesProposees: date("dates_proposees").array().notNull(),
    /**
     * Celles qu'il a proposées alors que la journée était DÉJÀ PLEINE.
     *
     * Sa règle du 23 août 2026 — *« si l'utilisateur juge qu'il peut rajouter un
     * chantier, il doit pouvoir le faire quand même »* — ne tient avec celle du
     * 22 — *« un jour déjà pris proposé, ça ne doit jamais se reproduire »* —
     * que si l'on sait, à la réponse du client, laquelle des deux s'applique.
     *
     * Un jour forcé : sa décision, le client peut le prendre. Un jour libre qui
     * s'est rempli depuis : il n'a rien décidé, et le client choisit ailleurs.
     *
     * **Calculée au serveur** à la création de l'envoi, jamais reçue de l'écran :
     * une valeur venue du navigateur ferait de cette colonne un moyen de forcer
     * n'importe quelle date.
     */
    datesForcees: date("dates_forcees").array().notNull().default([]),
    /**
     * LES JOURS DE CHAQUE PROPOSITION — sa règle du 17 septembre 2026 : *« un
     * chantier de deux jours, je veux lui proposer le premier jour le 18 et on
     * vient finir le chantier le 22 »*. Une liste par proposition, dans
     * l'ordre de `dates_proposees`, dont chaque entrée reste le PREMIER jour
     * de sa liste : le client répond toujours par ce premier jour, et le code
     * d'avant continue de lire des dates là où il en lisait.
     *
     * Absente (envois d'avant la migration 0095) : le chantier prend le bloc
     * d'affilée depuis la date retenue, comme toujours. Expand/contract —
     * `.claude/rules/deployment-safety.md`.
     */
    joursProposes: jsonb("jours_proposes").$type<string[][]>(),
    /**
     * LES JOURS QUE LE CLIENT A RETENUS — sa demande du 20 septembre 2026 :
     * elle choisit ses jours un à un, et ils peuvent ne pas se suivre.
     *
     * `date_retenue` n'en porte qu'un ; il ne suffit plus à redire ce qu'elle a
     * proposé, ni sur l'écran de retour qu'elle rouvre depuis son SMS, ni dans
     * la notification que le patron lit. Le PLANNING, lui, ne dépend pas de
     * cette colonne : `ecrireLesCreneaux` pose les créneaux à l'acceptation, et
     * c'est lui qui fait foi. Ceci est la mémoire de la réponse.
     *
     * Absente (réponses d'avant la migration 0097) : les jours se redéduisent
     * comme toujours — la liste de `jours_proposes` quand elle a pris une date
     * offerte, le bloc d'affilée depuis `date_retenue` sinon. Expand/contract —
     * `.claude/rules/deployment-safety.md`.
     */
    joursRetenus: jsonb("jours_retenus").$type<string[]>(),
    /**
     * Le client peut-il proposer une autre date que celles offertes ?
     *
     * Décidé par le patron **avant l'envoi** (17 août 2026), puis FIGÉ ici :
     * l'écran du client doit dire demain ce qu'il disait aujourd'hui. Vrai par
     * défaut — c'est le comportement qu'ont connu les envois déjà partis.
     */
    autreDateAutorisee: boolean("autre_date_autorisee").notNull().default(true),
    /**
     * LE PATRON A POSÉ LUI-MÊME LE CHANTIER — son choix B du 7 octobre 2026,
     * pour le client qui n'arrive pas à choisir ses dates (migration 0122).
     *
     * Vrai : le lien n'offre plus de dates, il montre celles où le chantier
     * est POSÉ et ne demande que l'accord. Les jours se lisent au planning à
     * chaque ouverture, jamais recopiés ici : un chantier déplacé ensuite
     * montre sa nouvelle place, et non celle d'hier.
     */
    datesFixeesParArtisan: boolean("dates_fixees_par_artisan").notNull().default(false),
    /**
     * L'accord vient d'un devis PAPIER signé, saisi par le patron, jamais d'un
     * clic du client. C'est ce qui le distingue d'une signature en ligne, et
     * ce qu'il faut pouvoir dire le jour d'un litige (migration 0122).
     */
    accordSurPapier: boolean("accord_sur_papier").notNull().default(false),
    /** Le compte qui a saisi l'accord papier. Une trace, sans clé étrangère. */
    accordPapierPar: uuid("accord_papier_par"),


    empreinteDevis: char("empreinte_devis", { length: 64 }).notNull(),
    envoyeAt: timestamp("envoye_at", { withTimezone: true }).notNull().defaultNow(),

    // « correction » : le client veut le même devis, corrigé. Ni un oui, ni un
    // non — la troisième issue qui manquait, et sans laquelle une coquille se
    // présentait au patron comme un refus (migration 0020).
    reponse: text("reponse", { enum: ["acceptee", "refusee", "correction"] }),
    responduAt: timestamp("repondu_at", { withTimezone: true }),
    dateRetenue: date("date_retenue"),
    dateContreProposee: boolean("date_contre_proposee").notNull().default(false),
    precisionClient: text("precision_client"),
    /**
     * Les jours que le client a touchés en demandant une CORRECTION : un
     * souhait, jamais une date retenue (migration 0109). C'est ce que la
     * feuille « Choisir la date » pose d'office au renvoi, pour que le patron
     * ne lui repropose pas les mêmes dates sans les avoir vues.
     */
    joursSouhaites: jsonb("jours_souhaites").$type<string[]>(),
    demarrageAnticipe: boolean("demarrage_anticipe").notNull().default(false),

    adresseIp: text("adresse_ip"),
    agentUtilisateur: text("agent_utilisateur"),
    /**
     * Le trait du client, signé au doigt sur son lien (migration 0182). NULL
     * sur un envoi d'avant, un refus, une correction, un accord papier.
     */
    signaturePng: text("signature_png"),
    /** Le devis recomposé avec sa signature ; celui de l'envoi ne change jamais. */
    pdfSigneCle: text("pdf_signe_cle"),
    vuParPatronAt: timestamp("vu_par_patron_at", { withTimezone: true }),
    /**
     * COMMENCER AVANT LA FIN DU DÉLAI (migration 0221, sa planche du
     * 8 décembre 2026). Il a demandé son accord pour commencer le
     * `accordDemandePour`, avant la fin de son délai ; sa réponse, son
     * instant et sa preuve suivent. Les règles : `src/lib/accord-avant-le-delai.ts`.
     */
    accordDemandeLe: timestamp("accord_demande_le", { withTimezone: true }),
    accordDemandePour: date("accord_demande_pour"),
    accordReponse: text("accord_reponse", { enum: ["oui", "attendre"] }),
    accordReponduAt: timestamp("accord_repondu_at", { withTimezone: true }),
    accordAdresseIp: text("accord_adresse_ip"),
    accordAgentUtilisateur: text("accord_agent_utilisateur"),
    /** La carte de sa réponse, vue sur l'accueil. */
    accordVuParPatronAt: timestamp("accord_vu_par_patron_at", { withTimezone: true }),
    /** « Ajouter sans son accord » : le jour et l'heure de son geste, et qui. */
    poseSansAccordLe: timestamp("pose_sans_accord_le", { withTimezone: true }),
    poseSansAccordPar: uuid("pose_sans_accord_par"),
  },
  (t) => [
    unique("envois_devis_jeton_uk").on(t.jeton),
    index("envois_devis_entreprise_chantier_idx").on(t.entrepriseId, t.chantierId),
    foreignKey({
      columns: [t.chantierId, t.entrepriseId],
      foreignColumns: [chantiers.id, chantiers.entrepriseId],
      name: "envois_devis_chantier_entreprise_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [t.devisId, t.entrepriseId],
      foreignColumns: [devis.id, devis.entrepriseId],
      name: "envois_devis_devis_entreprise_fk",
    }).onDelete("cascade"),
  ]
);

// File de purge des audios transcrits (voir docs/RGPD.md §4).
//
// Sans politique d'isolation, comme `fichiers_a_purger` : c'est une file de
// maintenance, sans donnée personnelle. Elle porte l'entreprise concernée pour
// que le planificateur — qui n'a le contexte d'aucune — puisse adopter celui de
// chacune avant d'écrire dans notes_vocales, sans jamais contourner
// l'isolation.
/**
 * Une acceptation de devis que le patron a défaite — son choix 3 du 7 octobre
 * 2026. L'acceptation effacée de `envois_devis` se recopie ici d'abord : c'est
 * la seule preuve qu'un accord a existé (migration 0123). `atlas_app` n'y a ni
 * UPDATE ni DELETE.
 */
export const acceptationsDefaites = pgTable(
  "acceptations_defaites",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    envoiId: uuid("envoi_id")
      .notNull()
      .references(() => envoisDevis.id, { onDelete: "cascade" }),
    chantierId: uuid("chantier_id").notNull(),
    vers: text("vers", { enum: ["attente", "refusee"] }).notNull(),
    responduAt: timestamp("repondu_at", { withTimezone: true }).notNull(),
    dateRetenue: date("date_retenue"),
    joursRetenus: jsonb("jours_retenus").$type<string[]>(),
    demarrageAnticipe: boolean("demarrage_anticipe").notNull(),
    accordSurPapier: boolean("accord_sur_papier").notNull(),
    adresseIp: text("adresse_ip"),
    agentUtilisateur: text("agent_utilisateur"),
    /** La signature du client, gardée avec la preuve de l'accord défait (migration 0182). */
    signaturePng: text("signature_png"),
    defaitePar: uuid("defaite_par").notNull(),
    defaiteAt: timestamp("defaite_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("acceptations_defaites_entreprise_envoi_idx").on(t.entrepriseId, t.envoiId)]
);

export const audiosAPurger = pgTable(
  "audios_a_purger",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    noteId: uuid("note_id")
      .notNull()
      .references(() => notesVocales.id, { onDelete: "cascade" }),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    storageKey: text("storage_key").notNull(),
    purgerLe: timestamp("purger_le", { withTimezone: true }).notNull(),
    misEnFileLe: timestamp("mis_en_file_le", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("audios_a_purger_note_uk").on(t.noteId),
    index("audios_a_purger_echeance_idx").on(t.purgerLe),
  ]
);

// --- Factures et TVA collectée (docs/AGENT.md §2.3) ------------------------
//
// Bâtie en brouillon quand le patron déclare la fin du chantier, figée à
// l'émission. Le relevé de TVA n'a pas de table : il se calcule à partir des
// factures émises, ce qui le rend incapable de diverger de ce qui a été
// facturé. Cette garantie repose sur l'immuabilité d'une facture émise, posée
// par trigger dans 0018_factures.sql.

export const factures = pgTable(
  "factures",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id").notNull(),
    chantierId: uuid("chantier_id").notNull(),
    /**
     * Le devis dont la facture reprend les lignes.
     *
     * **NUL = facture directe (migration 0086)**, faite sans devis — sa demande
     * du 10 septembre 2026 : un dépannage réglé sur place n'en a pas, et n'en
     * aura jamais. Il n'y a alors rien à reprendre, ni bloc « Le devis » :
     * toutes les lignes se saisissent à la main (`src/lib/bloc-de-la-ligne.ts`).
     *
     * Le nul n'est pas un trou dans les données : c'est le fait qu'il n'y a pas
     * eu de devis. L'alternative — un devis fantôme derrière chaque facture
     * directe — aurait consommé un numéro de la suite commerciale et fait
     * apparaître au relevé de TVA des références que personne ne peut produire.
     */
    devisId: uuid("devis_id"),

    numeroCommercial: text("numero_commercial").notNull(),
    statut: text("statut", { enum: ["brouillon", "emise"] }).notNull().default("brouillon"),


    // Instantané figé — même principe que le devis.
    entrepriseNom: text("entreprise_nom").notNull(),
    entrepriseAdresse: text("entreprise_adresse"),
    entrepriseSiret: text("entreprise_siret"),
    /** La mention du répertoire des métiers, figée comme le SIRET (migration 0128). */
    entrepriseNumeroRm: text("entreprise_numero_rm"),
    /**
     * Le régime de TVA **au jour de l'émission** (migration 0039).
     *
     * Figé ici, et non lu en direct : une facture émise sous franchise garde sa
     * mention « art. 293 B » même si l'artisan devient assujetti l'année
     * suivante. La lire dans `entreprises` réécrirait le passé sur une pièce
     * comptable.
     *
     * Nul pour les factures antérieures à la migration : le PDF se rabat alors
     * sur le taux appliqué, exactement comme avant.
     */
    entrepriseRegimeTva: text("entreprise_regime_tva", { enum: ["assujettie", "franchise"] }),
    /**
     * Le numéro de TVA intracommunautaire de l'émetteur, **au jour de
     * l'émission** (migration 0117).
     *
     * Mention obligatoire de toute facture d'un assujetti (CGI, ann. II,
     * art. 242 nonies A, I-4°). Il se saisissait dans Réglages depuis la
     * création du compte et ne partait sur AUCUNE facture : `identiteDeLEmetteur`
     * ne le recopiait pas. Constaté le 3 octobre 2026 en vérifiant la facture en
     * autoliquidation, où il est doublement attendu.
     *
     * NUL sur les factures d'avant : elles sont émises, donc immuables, et rien
     * ne s'imprime de plus sur elles.
     */
    entrepriseNumeroTva: text("entreprise_numero_tva"),
    /**
     * Ce que l'artisan facture et son option pour les débits, **au jour de
     * l'émission** (migration 0262), figés comme le régime de TVA : la mention
     * de la catégorie (CGI, ann. II, art. 242 nonies A, I-8° bis) et celle des
     * débits (11° bis) disent ce qui était vrai le jour où la pièce est partie.
     * NULS sur les factures d'avant : rien ne s'imprime de plus sur elles.
     */
    entrepriseCeQueVousFacturez: text("entreprise_ce_que_vous_facturez", { enum: CE_QUE_L_ON_FACTURE }),
    entrepriseTvaSurLesDebits: boolean("entreprise_tva_sur_les_debits"),
    entrepriseEmail: text("entreprise_email"),
    entrepriseTelephone: text("entreprise_telephone"),
    entrepriseIban: text("entreprise_iban"),
    /**
     * À qui le chèque est libellé, quand le compte n'est pas au nom de
     * l'enseigne (migration 0076). `NULL` = aucun titulaire distinct, et
     * l'ordre retombe sur le nom de l'entreprise — la règle vit dans
     * `src/lib/modalites-paiement.ts`, appelée par la page du client comme par
     * le PDF.
     */
    entrepriseTitulaireCompte: text("entreprise_titulaire_compte"),
    /**
     * L'IBAN dont le client a été prévenu pour CETTE facture (migration 0078).
     *
     * Rangé **nu**, et c'est ce qui referme la question à chaque changement de
     * banque : s'il ne vaut pas l'IBAN d'aujourd'hui, il reste à prévenir. Un
     * simple drapeau resterait levé au second changement, et le client ne
     * saurait jamais où virer.
     */
    ibanSignale: text("iban_signale"),
    /**
     * Les trois mentions légales, et leur emplacement (migration 0072) —
     * lues sur l'ENTREPRISE à la création de la facture depuis la migration
     * 0076, comme le reste de l'identité de l'émetteur. Nulles pour les
     * factures antérieures à 0072.
     */
    entrepriseFormeJuridique: text("entreprise_forme_juridique"),
    entrepriseCapitalSocial: numeric("entreprise_capital_social", { precision: 12, scale: 2 }),
    entrepriseVilleRcs: text("entreprise_ville_rcs"),
    entrepriseMentionsLegalesPosition: text("entreprise_mentions_legales_position", {
      enum: ["sous_nom", "bas", "aucune"],
    }),
    /**
     * La décennale et le médiateur AU JOUR DU DOCUMENT (migration 0094).
     *
     * Figés comme le SIRET, et pour une raison qui compte davantage : un numéro
     * de contrat d'assurance change, et c'est cette pièce-là qui prouve la
     * couverture au moment du chantier. Les lire en direct réécrirait le passé.
     *
     * Nuls sur tout ce qui existait avant : rien de plus ne s'imprime.
     */
    entrepriseAssureurDecennale: text("entreprise_assureur_decennale"),
    // Figées avec l'assureur (migration 0121) : c'est l'attestation du jour de
    // la pièce qui prouve la couverture du chantier.
    entrepriseAdresseAssureurDecennale: text("entreprise_adresse_assureur_decennale"),
    entrepriseAttestationDecennaleCle: text("entreprise_attestation_decennale_cle"),
    entrepriseAttestationDecennaleMime: text("entreprise_attestation_decennale_mime"),
    entrepriseContratDecennale: text("entreprise_contrat_decennale"),
    entrepriseCouvertureDecennale: text("entreprise_couverture_decennale"),
    entrepriseMediateurNom: text("entreprise_mediateur_nom"),
    entrepriseMediateurCoordonnees: text("entreprise_mediateur_coordonnees"),

    clientNom: text("client_nom"),
    // Recopiée comme le nom : un document dit comment on s'adressait à son
    // destinataire LE JOUR OÙ il a été établi. Corriger une fiche client ne
    // doit pas réécrire un devis déjà parti (migration 0038).
    clientCivilite: text("client_civilite", { enum: ["mr", "mme", "entreprise", "public"] }),
    /** Le SIRET d'une entreprise cliente, figé comme son nom (migration 0119). */
    clientSiret: text("client_siret"),
    /**
     * L'entreprise cliente établie hors de France (migration 0263), reprise de
     * sa fiche tant que la facture est un brouillon (`clientDuBrouillon`), figée
     * à l'émission : c'est ce jour-là qu'elle part en PDF plutôt qu'en facture
     * électronique. NUL : jamais dit, et toute facture d'avant.
     */
    clientALEtranger: boolean("client_a_l_etranger"),
    /**
     * Pour Chorus Pro (migration 0137) : le code service, repris de la fiche et
     * modifiable pour cette facture, et le numéro d'engagement de SON bon de
     * commande. Figés comme le SIRET ; nuls hors client public.
     */
    clientCodeService: text("client_code_service"),
    clientNumeroEngagement: text("client_numero_engagement"),
    clientAdresse: text("client_adresse"),
    clientTelephone: text("client_telephone"),
    clientEmail: text("client_email"),

    adresseChantier: text("adresse_chantier"),

    dateEmission: date("date_emission").notNull(),
    dateEcheance: date("date_echeance"),
    /**
     * La date des travaux (migration 0118), mention obligatoire quand elle
     * diffère de la date de la facture (CGI, ann. II, art. 242 nonies A).
     * Remplie d'après le planning à la création, modifiable en brouillon : son
     * choix 6A du 3 octobre 2026. NUL sur les factures d'avant.
     */
    dateTravaux: date("date_travaux"),
    /**
     * Sous-traitance du bâtiment, sans TVA : l'autoliquidation (CGI,
     * art. 283-2 nonies), migration 0118. Basculer met les taux de la pièce à
     * zéro, EN BASE, et range ceux d'avant dans `tauxAvantAutoliquidation` :
     * tout ce qui lit une facture (écran, PDF, page du client, paiements,
     * avoirs, relevé) la lit donc sans TVA sans avoir à connaître ce drapeau.
     */
    autoliquidation: boolean("autoliquidation").notNull().default(false),
    /**
     * La case « Services à la personne » (migration 0178), reprise du devis.
     * Elle se change encore tant que la facture est un brouillon ; arrêtée,
     * `trg_facture_immuable` la fige avec le reste.
     */
    servicesALaPersonne: boolean("services_a_la_personne").notNull().default(false),
    /**
     * Chez qui fait les deux, ce que CETTE facture porte (migration 0262, son
     * choix A du 27 décembre 2026 : « Prestations » d'office). Elle se change
     * tant que la facture est un brouillon ; `categorieDeLaFacture` la lit avec
     * le réglage figé. NUL : rien touché.
     */
    categorieOperations: text("categorie_operations", { enum: CE_QUE_L_ON_FACTURE }),
    /** Le numéro de TVA du donneur d'ordre, imprimé sous son nom (242 nonies A, I-4°). */
    clientNumeroTva: text("client_numero_tva"),
    tauxAvantAutoliquidation: jsonb("taux_avant_autoliquidation").$type<{
      facture: string;
      lignes: Record<string, string | null>;
    }>(),
    conditionsPaiement: text("conditions_paiement"),
    devise: char("devise", { length: 3 }).notNull().default("EUR"),

    tauxTva: numeric("taux_tva", { precision: 5, scale: 2 }).notNull().default("20.00"),
    /** APRÈS réduction, comme sur le devis — voir `devis.totalHt`. */
    totalHt: numeric("total_ht", { precision: 10, scale: 2 }).notNull(),
    totalTva: numeric("total_tva", { precision: 10, scale: 2 }).notNull(),
    totalTtc: numeric("total_ttc", { precision: 10, scale: 2 }).notNull(),
    /**
     * La méthode du réglage de l'entreprise le jour de l'émission (migration
     * 0268) : ses règlements se partagent sous elle, même si le réglage change
     * ensuite. Celle d'un brouillon n'a pas de sens : l'émission l'écrit.
     */
    methodeDesTaux: text("methode_des_taux", { enum: ["proportion", "taux_haut"] })
      .notNull()
      .default("proportion"),

    /**
     * Recopié du devis à la création de la facture (migration 0048).
     *
     * Une remise accordée sur le devis puis absente de la facture ferait payer
     * au client le prix qu'on venait de lui retirer.
     */
    reductionPourcent: numeric("reduction_pourcent", { precision: 5, scale: 2 }),
    reductionMontant: numeric("reduction_montant", { precision: 10, scale: 2 }),
    /**
     * « dont main d'œuvre HT », recopiée du devis à la création (migration
     * 0092) et retouchable en brouillon. Nommée, jamais comptée.
     */
    mainDoeuvreHt: numeric("main_doeuvre_ht", { precision: 12, scale: 2 }),
    /** Le titre du devis, recopié — c'est le même papier (migration 0092). */
    titre: text("titre"),

    pdfStorageKey: text("pdf_storage_key"),
    pdfChecksum: text("pdf_checksum"),

    /**
     * L'ALLURE DE SES DOCUMENTS, FIGÉE AU MOMENT DE L'ENVOI (migration 0074).
     *
     * **Sa décision du 4 septembre 2026 :** *« une facture partie ne change plus
     * d'aspect : mon client doit retrouver en ligne exactement ce qu'il a reçu
     * en PDF, y compris six mois plus tard. Un changement de réglage ne rattrape
     * pas les anciennes, c'est voulu. »*
     *
     * C'est la même règle que l'identité de l'entreprise, le régime de TVA
     * (0039) et les mentions légales (0072) : ce qui part figé reste figé.
     * L'aspect était le dernier à ne pas l'être — la page du client le lisait
     * sur l'entreprise, donc à l'instant de la consultation.
     *
     * **Les trois NULLES ensemble** veulent dire « facture antérieure à 0074 » :
     * son aspect n'a jamais été relevé, et la page retombe sur l'allure vivante
     * de l'entreprise. Ce repli porte l'historique — ne pas le retirer.
     *
     * **Écrites, elles valent le DÉFAUT en clair** quand il n'avait rien réglé —
     * l'inverse de ce que fait `entreprises`, et pour la raison inverse : là-bas
     * c'est une préférence vivante, ici un constat. Voir la migration.
     */
    docTypographie: text("doc_typographie"),
    docFond: text("doc_fond"),
    docAccent: text("doc_accent"),
    /**
     * La place du logo le jour de l'émission (migration 0222). `null` : celle
     * d'aujourd'hui, que toute facture émise avant ce lot portait.
     */
    docPlaces: jsonb("doc_places"),
    /**
     * Sa forme le jour de l'émission (migration 0278) : `null`, la forme Cause,
     * que toute facture émise avant ce lot portait ; sinon son tableau en
     * cases, relu par `lireForme(…, "facture")`.
     */
    docForme: jsonb("doc_forme"),

    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid("created_by").references(() => users.id),
    emiseLe: timestamp("emise_le", { withTimezone: true }),
    /**
     * Partie par « Envoyer en PDF » (migration 0235) : le jour, écrit dans
     * l'arrêt. `null` : partie par le lien du client, ou pas encore partie.
     */
    envoyeeEnPdfLe: timestamp("envoyee_en_pdf_le", { withTimezone: true }),
  },
  (t) => [
    unique("factures_chantier_uk").on(t.chantierId),
    unique("factures_id_entreprise_uk").on(t.id, t.entrepriseId),
    unique("factures_entreprise_numero_uk").on(t.entrepriseId, t.numeroCommercial),
    foreignKey({
      columns: [t.chantierId, t.entrepriseId],
      foreignColumns: [chantiers.id, chantiers.entrepriseId],
      name: "factures_chantier_entreprise_fk",
    }).onDelete("restrict"),
    foreignKey({
      columns: [t.devisId, t.entrepriseId],
      foreignColumns: [devis.id, devis.entrepriseId],
      name: "factures_devis_entreprise_fk",
    }).onDelete("restrict"),
  ]
);

/**
 * Les avoirs (migration 0101) : la facture rectificative, qui ne se modifie
 * jamais. BOFiP BOI-TVA-DECLA-30-20-20-20, §220 et §260 : la facture visée,
 * sa date, le HT et la TVA de la réduction. Le verrou est en base
 * (`trg_avoir_immuable`) ; ses lignes vivent dans `lignes` pour être verrouillées
 * avec lui.
 */
export const avoirs = pgTable(
  "avoirs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    factureId: uuid("facture_id").notNull(),
    numero: text("numero").notNull(),
    dateEmission: date("date_emission").notNull(),
    motif: text("motif").notNull(),
    /** La ligne de la facture visée ; `null` = toute la facture. */
    ligneFactureId: uuid("ligne_facture_id"),
    totalHt: numeric("total_ht", { precision: 12, scale: 2 }).notNull(),
    totalTva: numeric("total_tva", { precision: 12, scale: 2 }).notNull(),
    totalTtc: numeric("total_ttc", { precision: 12, scale: 2 }).notNull(),
    lignes: jsonb("lignes").$type<LigneAvoirStockee[]>().notNull(),
    pdfStorageKey: text("pdf_storage_key").notNull(),
    pdfChecksum: text("pdf_checksum").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  },
  (t) => [
    unique("avoirs_entreprise_numero_uk").on(t.entrepriseId, t.numero),
    unique("avoirs_id_entreprise_uk").on(t.id, t.entrepriseId),
    index("avoirs_facture_idx").on(t.factureId),
    index("avoirs_entreprise_date_idx").on(t.entrepriseId, t.dateEmission),
    foreignKey({
      name: "avoirs_facture_entreprise_fk",
      columns: [t.factureId, t.entrepriseId],
      foreignColumns: [factures.id, factures.entrepriseId],
    }),
  ]
);

/**
 * Les factures qu'il a déclarées « Il ne me paiera pas » (migration 0101).
 *
 * Une table à part, parce qu'une facture émise ne se modifie pas (et le BOFiP
 * le dit pour l'impayé, §310). La ligne s'efface quand il paie.
 */
export const facturesNonPayees = pgTable(
  "factures_non_payees",
  {
    factureId: uuid("facture_id").primaryKey(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    declareeLe: timestamp("declaree_le", { withTimezone: true }).notNull().defaultNow(),
    declareePar: uuid("declaree_par").references(() => users.id, { onDelete: "set null" }),
  },
  (t) => [
    foreignKey({
      name: "factures_non_payees_facture_entreprise_fk",
      columns: [t.factureId, t.entrepriseId],
      foreignColumns: [factures.id, factures.entrepriseId],
    }),
  ]
);

/**
 * Les règlements reçus sur une facture (migration 0045).
 *
 * **Sa demande du 14 août 2026 :** *« lorsque la facture part, au lieu qu'elle
 * rentre directement dans le relevé, elle arrive dans un endroit en attente ;
 * lorsque j'ai reçu le paiement, je clique sur valider et boum, elle va dans le
 * relevé. »*
 *
 * **Plusieurs lignes par facture, et c'est le point :** un acompte se note comme
 * un solde, et seule la part encaissée entre au relevé — au prorata du TTC
 * (`src/lib/exigibilite-tva.ts`). La part de TVA n'est PAS stockée ici : la
 * figer la ferait diverger de la facture le jour où un avoir la corrige.
 *
 * **`origine` distingue trois choses qui n'ont pas la même valeur** : ce qu'il a
 * saisi (`saisi`), ce que la migration a supposé pour ne pas déplacer un relevé
 * déjà déclaré (`reprise`, et l'écran le dit), et ce qu'une banque proposera un
 * jour (`banque`, `docs/A-FAIRE.md` §13).
 */
export const paiementsFacture = pgTable(
  "paiements_facture",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id").notNull(),
    /**
     * La facture qu'il règle. `null` : un acompte noté sur son chantier avant
     * que la facture existe (migration 0238) ; elle s'y pose quand la facture
     * naît (`porterLesAcomptesNotes`). L'un de `factureId` et `chantierId` est
     * toujours là.
     */
    factureId: uuid("facture_id"),
    /**
     * Le chantier où cet acompte a été noté, au fil des travaux (migration
     * 0238, sa demande du 19 décembre 2026 : « Si c'est un chantier qui dure
     * sur 6 mois, il faut pouvoir noter tous les acomptes »). Il le garde une
     * fois la facture née : c'est là qu'il l'a noté. `null` : un règlement
     * noté sur une facture.
     */
    chantierId: uuid("chantier_id"),
    /** Date civile : c'est elle qui décide du mois ou du trimestre déclaré. */
    datePaiement: date("date_paiement").notNull(),
    montant: numeric("montant", { precision: 12, scale: 2 }).notNull(),
    moyen: text("moyen", { enum: ["virement", "cheque", "especes", "carte", "avance_immediate", "autre"] }),
    note: text("note"),
    /** Le numéro du chèque (migration 0092) — « chèque n° 1806028 » sur la facture. */
    numero: text("numero"),
    /**
     * Ce que CE règlement est, écrit par lui (migration 0098).
     *
     * `null` : le nom se déduit du rang et des acomptes du devis — « Acompte
     * 30 % » (`nomAcompte`). Dès qu'il écrit quelque chose, c'est ce mot-là
     * qui s'affiche et qui s'imprime : des arrhes ou un avoir ne sont pas des
     * acomptes, et le deviner à sa place mettrait un mot faux sur la pièce
     * comptable de sa cliente.
     */
    libelle: text("libelle"),
    /**
     * Le versement qui termine le paiement : posé par l'interrupteur « Facture
     * acquittée » (migration 0092), ou par un règlement de Terminés qui ne
     * laisse plus rien à payer. Il s'écrit « Solde » (`nomAcompte`). Celui de
     * l'interrupteur se retire quand on éteint.
     */
    solde: boolean("solde").notNull().default(false),
    origine: text("origine", { enum: ["saisi", "reprise", "banque"] }).notNull().default("saisi"),
    /**
     * L'acompte du devis que ce règlement EST (migration 0237) : son rang, 1 à
     * la signature, 2 à mi-parcours, 3 à l'avancement. Il fait son nom
     * (« Acompte 30 % », `nomAcompte`) et le coche sur la facture.
     *
     * `null` : un règlement qui n'est pas un acompte du devis, le solde, des
     * arrhes, ce que pose « Règlement reçu ». Le nom se déduisait de la place
     * dans la liste : décocher le premier de deux acomptes aurait donné au
     * second le nom du premier.
     */
    acompteRang: smallint("acompte_rang"),
    /**
     * La TVA d'un acompte reçu avant sa facture, calculée le jour où il est
     * noté sur le devis qui fait foi (migration 0255, `partsDeLAcompte`).
     * `null` : il attend sa facture (un règlement de facture, ou un acompte
     * sans devis envoyé).
     */
    tvaDeLAcompte: jsonb("tva_de_l_acompte").$type<TvaDeLAcompte>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("paiements_facture_facture_idx").on(t.entrepriseId, t.factureId),
    index("paiements_facture_date_idx").on(t.entrepriseId, t.datePaiement),
  ]
);

/**
 * La facture d'acompte (migration 0256) : sa réponse « 4. Oui » du 20 décembre
 * 2026 et la B du 22 décembre. Une pièce de la suite des factures, faite à son
 * geste sous un acompte reçu d'un client professionnel, figée comme un avoir.
 * Elle tient son acompte : la clé n'a pas de cascade.
 */
export const facturesDAcompte = pgTable(
  "factures_d_acompte",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    paiementId: uuid("paiement_id").notNull(),
    numero: text("numero").notNull(),
    dateEmission: date("date_emission").notNull(),
    /** Le devis dont l'acompte est la part ; `null` sans devis, `travaux` le dit alors (migration 0274). */
    devisNumero: text("devis_numero"),
    /** Le nom du chantier à son émission, quand aucun devis n'est parti (0274) : sa ligne nomme les travaux. */
    travaux: text("travaux"),
    clientNom: text("client_nom"),
    // L'émetteur tel que sa page le dit, figé à l'émission comme son PDF
    // (migration 0265) ; `null` : émise avant, elle lit le nom du jour.
    entrepriseNom: text("entreprise_nom"),
    entrepriseFormeJuridique: text("entreprise_forme_juridique"),
    parts: jsonb("parts").$type<PartFigee[]>().notNull(),
    totalHt: numeric("total_ht", { precision: 12, scale: 2 }).notNull(),
    totalTva: numeric("total_tva", { precision: 12, scale: 2 }).notNull(),
    totalTtc: numeric("total_ttc", { precision: 12, scale: 2 }).notNull(),
    pdfStorageKey: text("pdf_storage_key").notNull(),
    pdfChecksum: text("pdf_checksum").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  },
  (t) => [
    unique("factures_d_acompte_paiement_uk").on(t.paiementId),
    unique("factures_d_acompte_entreprise_numero_uk").on(t.entrepriseId, t.numero),
    unique("factures_d_acompte_id_entreprise_uk").on(t.id, t.entrepriseId),
    index("factures_d_acompte_entreprise_date_idx").on(t.entrepriseId, t.dateEmission),
    foreignKey({
      name: "factures_d_acompte_paiement_entreprise_fk",
      columns: [t.paiementId, t.entrepriseId],
      foreignColumns: [paiementsFacture.id, paiementsFacture.entrepriseId],
    }),
  ]
);

/** Le lien d'une facture d'acompte, envoyé comme celui d'une facture (migration 0256). */
export const envoisFacturesDAcompte = pgTable(
  "envois_factures_d_acompte",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    factureDAcompteId: uuid("facture_d_acompte_id").notNull(),
    jeton: text("jeton").notNull(),
    expireAt: timestamp("expire_at", { withTimezone: true }).notNull(),
    canal: text("canal", { enum: CANAUX }).notNull(),
    envoyeAt: timestamp("envoye_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("envois_factures_d_acompte_jeton_uk").on(t.jeton),
    index("envois_factures_d_acompte_piece_idx").on(t.entrepriseId, t.factureDAcompteId),
    foreignKey({
      name: "envois_factures_d_acompte_piece_fk",
      columns: [t.factureDAcompteId, t.entrepriseId],
      foreignColumns: [facturesDAcompte.id, facturesDAcompte.entrepriseId],
    }).onDelete("cascade"),
  ]
);

/**
 * Les règlements retirés d'une facture (migration 0103), gardés pour leur
 * trace : sa planche du 26 septembre 2026, « la B ». Un règlement retiré
 * quitte `paiements_facture`, donc aucun total ne le compte plus, et
 * « Remettre » l'y ramène avec le même identifiant.
 */
export const reglementsRetires = pgTable(
  "reglements_retires",
  {
    id: uuid("id").primaryKey(),
    entrepriseId: uuid("entreprise_id").notNull(),
    factureId: uuid("facture_id").notNull(),
    datePaiement: date("date_paiement").notNull(),
    montant: numeric("montant", { precision: 12, scale: 2 }).notNull(),
    moyen: text("moyen", { enum: ["virement", "cheque", "especes", "carte", "avance_immediate", "autre"] }),
    note: text("note"),
    numero: text("numero"),
    libelle: text("libelle"),
    solde: boolean("solde").notNull().default(false),
    origine: text("origine", { enum: ["saisi", "reprise", "banque"] }).notNull(),
    /** L'acompte du devis qu'il était (migration 0237) : « Remettre » le rend tel quel. */
    acompteRang: smallint("acompte_rang"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    retireLe: timestamp("retire_le", { withTimezone: true }).notNull().defaultNow(),
    retirePar: uuid("retire_par"),
    /** Le virement dont la ligne l'apportait (migration 0252) : « Remettre » le lui rend. */
    virementId: uuid("virement_id"),
    /** La TVA qu'il avait figée, acompte reçu avant sa facture (migration 0255) : « Remettre » la lui rend. */
    tvaDeLAcompte: jsonb("tva_de_l_acompte").$type<TvaDeLAcompte>(),
  },
  (t) => [index("reglements_retires_facture_idx").on(t.entrepriseId, t.factureId)]
);

/**
 * L'annulation, au dossier suivant, d'un règlement retiré après l'arrêt du
 * dossier qui l'a rangé (migration 0252, sa décision du 15 décembre 2026).
 * Écrite au geste, jamais réécrite : ce qu'un dossier arrêté a reçu ne se lit
 * plus ailleurs. `src/lib/ecritures-correctives.ts` dit ce qu'elle écrit.
 */
export const ecrituresCorrectives = pgTable(
  "ecritures_correctives",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id").notNull(),
    reglementId: uuid("reglement_id").notNull(),
    /** `null` : un acompte noté sur son chantier, avant sa facture (migration 0255) ; `factureNumero` est alors son devis. */
    factureId: uuid("facture_id"),
    factureNumero: text("facture_numero").notNull(),
    client: text("client").notNull(),
    moyen: text("moyen", { enum: ["virement", "cheque", "especes", "carte", "avance_immediate", "autre"] }),
    numero: text("numero"),
    compte: text("compte", { enum: ["banque", "chequesAEncaisser", "cartesAEncaisser", "caisse", "aClasser"] }).notNull(),
    reprise: text("reprise", { enum: ["banque", "chequesAEncaisser", "cartesAEncaisser", "caisse", "aClasser"] }),
    montant: numeric("montant", { precision: 12, scale: 2 }).notNull(),
    tva: numeric("tva", { precision: 12, scale: 2 }).notNull(),
    // Le jour du patron, pris par la base au même instant que `saisieLe`.
    jour: date("jour").notNull().default(sql`((now() AT TIME ZONE 'Europe/Paris')::date)`),
    saisieLe: timestamp("saisie_le", { withTimezone: true }).notNull().defaultNow(),
    jourDOrigine: date("jour_d_origine").notNull(),
    saisieDOrigine: timestamp("saisie_d_origine", { withTimezone: true }).notNull(),
    virementId: uuid("virement_id"),
    /**
     * L'annulation d'un acompte que sa facture n'a pas repris dans un dossier
     * arrêté (migration 0255) : la base qu'il avait mise au 4191. `null` : un
     * règlement, qui s'annule par le 411.
     */
    acompteHt: numeric("acompte_ht", { precision: 12, scale: 2 }),
    faitePar: uuid("faite_par"),
  },
  (t) => [index("ecritures_correctives_saisie_idx").on(t.entrepriseId, t.saisieLe)]
);

/**
 * Une ligne d'un dossier arrêté, corrigée depuis (migration 0258) : ce que
 * l'arrêté avait écrit, ce qu'elle dit maintenant. Écrite au geste, comme
 * `ecrituresCorrectives` ; `src/lib/rectifications.ts` dit ce que le dossier
 * suivant en écrit.
 */
export const rectifications = pgTable(
  "rectifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    dossierId: uuid("dossier_id").notNull(),
    /** L'un ou l'autre, comme un verdict (migration 0246). */
    mouvementId: uuid("mouvement_id"),
    achatId: uuid("achat_id"),
    avant: jsonb("avant").$type<EtatEcrit>(),
    apres: jsonb("apres").$type<EtatEcrit>(),
    /** Son comptable, quand c'est lui qui corrige ; `null` : le patron. */
    comptable: text("comptable"),
    /** « Déjà fait dans mon logiciel » : le dossier suivant ne l'écrit pas. */
    ailleursLe: timestamp("ailleurs_le", { withTimezone: true }),
    jour: date("jour").notNull().default(sql`((now() AT TIME ZONE 'Europe/Paris')::date)`),
    saisieLe: timestamp("saisie_le", { withTimezone: true }).notNull().default(sql`clock_timestamp()`),
    faitePar: uuid("faite_par").references(() => users.id, { onDelete: "set null" }),
  },
  (t) => [index("rectifications_saisie_idx").on(t.entrepriseId, t.saisieLe)]
);

/**
 * Le journal des paiements (migration 0202) : chaque paiement noté, corrigé ou
 * retiré y laisse une ligne, chaînée à la précédente par son empreinte. Écrit
 * par un déclencheur de la base, jamais par le code : l'application n'a que le
 * droit de le lire (logiciel de caisse, CGI art. 286, I, 3° bis). Rien ne
 * s'en montre à l'écran ; il part dans Mes données.
 */
export const journalDesPaiements = pgTable(
  "journal_des_paiements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id").notNull(),
    rang: bigint("rang", { mode: "number" }).notNull(),
    geste: text("geste", { enum: ["repris", "ajoute", "modifie", "retire"] }).notNull(),
    paiementId: uuid("paiement_id").notNull(),
    /** `null` : un acompte noté sur son chantier, avant sa facture (migration 0238). */
    factureId: uuid("facture_id"),
    datePaiement: date("date_paiement").notNull(),
    montant: numeric("montant", { precision: 12, scale: 2 }).notNull(),
    moyen: text("moyen"),
    numero: text("numero"),
    libelle: text("libelle"),
    solde: boolean("solde").notNull(),
    origine: text("origine").notNull(),
    ecritLe: timestamp("ecrit_le", { withTimezone: true }).notNull(),
    /** Qui a fait le geste (migration 0204) ; vide quand Cause l'a fait seule, ou pour la reprise de 0202. */
    ecritPar: uuid("ecrit_par"),
    empreintePrecedente: text("empreinte_precedente").notNull(),
    empreinte: text("empreinte").notNull(),
  },
  (t) => [
    unique("journal_des_paiements_rang_unique").on(t.entrepriseId, t.rang),
    index("journal_des_paiements_paiement_idx").on(t.entrepriseId, t.paiementId),
  ]
);

/**
 * La clôture de chaque année du journal des paiements (migration 0204) :
 * écrite par la base au premier paiement de l'année suivante, chaînée à la
 * précédente, et que l'application ne peut que lire.
 */
export const cloturesDuJournal = pgTable(
  "clotures_du_journal",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id").notNull(),
    annee: integer("annee").notNull(),
    lignes: bigint("lignes", { mode: "number" }).notNull(),
    premierRang: bigint("premier_rang", { mode: "number" }).notNull(),
    dernierRang: bigint("dernier_rang", { mode: "number" }).notNull(),
    derniereEmpreinte: text("derniere_empreinte").notNull(),
    closeLe: timestamp("close_le", { withTimezone: true }).notNull(),
    /** Ce que l'année a encaissé, et le total depuis le premier paiement (migration 0205). */
    totalAnnee: numeric("total_annee", { precision: 14, scale: 2 }),
    grandTotal: numeric("grand_total", { precision: 14, scale: 2 }),
    empreintePrecedente: text("empreinte_precedente").notNull(),
    empreinte: text("empreinte").notNull(),
  },
  (t) => [unique("clotures_du_journal_annee_unique").on(t.entrepriseId, t.annee)]
);

/** L'attestation de caisse signée par l'artisan, pour une version de Cause (migration 0205). */
export const attestationsCaisse = pgTable(
  "attestations_caisse",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id").notNull(),
    version: text("version").notNull(),
    signePar: uuid("signe_par").notNull(),
    nomDuSignataire: text("nom_du_signataire").notNull(),
    signeLe: timestamp("signe_le", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("attestations_caisse_version_unique").on(t.entrepriseId, t.version)]
);

export const lignesFacture = pgTable(
  "lignes_facture",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id").notNull(),
    factureId: uuid("facture_id").notNull(),
    libelle: text("libelle").notNull(),
    /**
     * La mise en forme de la description (migration 0220) : des morceaux de
     * texte et leurs drapeaux, jamais du HTML. Ne s'applique que si son texte
     * redonne `libelle` (`formeDuLibelle`, `src/lib/mise-en-forme.ts`).
     */
    miseEnForme: jsonb("mise_en_forme"),
    quantite: numeric("quantite", { precision: 10, scale: 2 }).notNull().default("1"),
    prixUnitaire: numeric("prix_unitaire", { precision: 10, scale: 2 }).notNull(),
    montant: numeric("montant", { precision: 10, scale: 2 }).notNull(),
    /**
     * Le taux de sa catégorie, recopié du devis (migration 0073).
     *
     * **Sans lui, une facture née d'un devis à deux TVA se réglerait sur un
     * seul taux** — et l'écart partirait dans une déclaration trimestrielle.
     */
    tauxTva: numeric("taux_tva", { precision: 5, scale: 2 }),
    /** Recopiée du devis (migration 0092) : « 3 ml », pas « 3 ». */
    /**
     * Sur la ligne d'un forfait lié ici, les lignes qu'elle a remplacées
     * (migration 0229, `LigneDeFactureDuForfait`) : « Délier » les rend.
     */
    lignesDuForfait: jsonb("lignes_du_forfait"),
    unite: text("unite"),
    /** La référence de l'article (migration 0278), descendue du devis ou tapée dans sa case. */
    reference: text("reference"),
    ordre: integer("ordre").notNull().default(0),
    /**
     * D'où vient cette ligne — du devis accepté, ou du travail ajouté après
     * (migration 0082).
     *
     * **Sans elle, reprendre le devis effacerait les travaux supplémentaires en
     * silence** : `reprendreLeDevisSurLaFacture` vide les lignes pour recopier
     * le dernier devis envoyé. C'est le défaut que cette colonne rend
     * impossible, et c'est sa seule raison d'exister — le montant, le taux et
     * l'ordre, eux, se portent déjà comme n'importe quelle ligne.
     */
    supplement: boolean("supplement").notNull().default(false),
  },
  (t) => [
    index("lignes_facture_facture_idx").on(t.factureId),
    index("lignes_facture_bloc_idx").on(t.factureId, t.supplement, t.ordre),
    foreignKey({
      columns: [t.factureId, t.entrepriseId],
      foreignColumns: [factures.id, factures.entrepriseId],
      name: "lignes_facture_facture_entreprise_fk",
    }).onDelete("cascade"),
  ]
);

/**
 * Transmission de la facture au client — le pendant d'`envoisDevis`, en plus
 * simple : une facture ne se négocie pas.
 *
 * Elle existe parce que le patron a vu « facture arrêtée » et compris « facture
 * partie », alors que rien ne la portait jusqu'à son client (6 août 2026).
 * Aucun prestataire n'envoie à sa place (`docs/A-FAIRE.md` §5) : la facture
 * part de sa messagerie, et le lien qu'il transmet est celui-ci.
 */
export const envoisFactures = pgTable(
  "envois_factures",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    factureId: uuid("facture_id").notNull(),

    // Seule clé d'accès au document : imprévisible, jamais dérivée d'un
    // identifiant existant.
    jeton: text("jeton").notNull(),
    expireAt: timestamp("expire_at", { withTimezone: true }).notNull(),
    canal: text("canal", { enum: CANAUX }).notNull(),
    envoyeAt: timestamp("envoye_at", { withTimezone: true }).notNull().defaultNow(),
    /**
     * **L'e-mail ou le numéro tapé pour CET envoi** (migration 0160), quand le
     * client était supprimé : sa fiche n'en a plus, et ce qu'il tape ne s'y
     * écrit pas (son choix du 3 novembre 2026, « pour cet envoi seulement »).
     * Nul : Atlas ne l'a pas noté. Un canal corrigé le remet à nul.
     */
    destinataire: text("destinataire"),

    /**
     * **Quand le client a ouvert son lien** (migration 0081), et Atlas la note
     * tout seul.
     *
     * C'est la date qui vaut, parce qu'elle ne dépend pas de sa bonne volonté :
     * `accuse_at` ci-dessous peut ne jamais venir. Écrite **une seule fois** —
     * ce qu'on oppose à « je ne l'ai jamais reçue », c'est la PREMIÈRE fois.
     */
    ouverteAt: timestamp("ouverte_at", { withTimezone: true }),
    /** La case qu'il coche. Un geste volontaire, donc plus parlant, mais facultatif. */
    accuseAt: timestamp("accuse_at", { withTimezone: true }),
    adresseIp: text("adresse_ip"),
    agentUtilisateur: text("agent_utilisateur"),
    /**
     * N'efface que la CARTE de l'accueil, jamais les deux dates ci-dessus.
     *
     * Sa question du 9 septembre 2026 : *« en cas de litige, où est-ce que
     * l'utilisateur va rechercher cette info ? »* — une preuve qui disparaît
     * avec l'alerte qui l'annonçait ne prouve rien.
     */
    vuParPatronAt: timestamp("vu_par_patron_at", { withTimezone: true }),
    /**
     * **L'exemplaire acquitté que CE lien sert** (migration 0141). Nul : le
     * lien sert le PDF archivé de la facture, celui du premier envoi. La
     * facture émise ne se réécrit jamais ; l'exemplaire acquitté est un second
     * fichier, avec le même numéro et le tampon en plus.
     */
    pdfStorageKey: text("pdf_storage_key"),
    /** La date du tampon, « Acquittée le … », que la page du client montre. */
    acquitteeLe: date("acquittee_le"),
    /** Les règlements imprimés sur l'exemplaire (`empreinteDesReglements`). */
    empreinteReglements: text("empreinte_reglements"),
  },
  (t) => [
    unique("envois_factures_jeton_uk").on(t.jeton),
    foreignKey({
      columns: [t.factureId, t.entrepriseId],
      foreignColumns: [factures.id, factures.entrepriseId],
      name: "envois_factures_facture_entreprise_fk",
    }).onDelete("cascade"),
  ]
);

/**
 * Le vocabulaire du métier et les règles de chiffrage — PARTAGÉS.
 *
 * Aucune donnée de client ici : ni nom, ni adresse, ni prix. Ce sont des mots et
 * des principes, et c'est précisément ce qui les rend partageables sans risque.
 * Ils partent avec l'application chez tous les futurs clients — décision du
 * patron du 7 août 2026, consignée dans `docs/QUESTIONS.md` §10.
 *
 * Même choix que `catalogue_prestations` : pas d'`entreprise_id`, donc pas de
 * politique d'isolation. Une table sans donnée personnelle n'a rien à isoler,
 * et lui en poser une ferait croire à une protection qui ne protège rien.
 */
export const termesMetier = pgTable(
  "termes_metier",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    nature: text("nature", { enum: ["mot", "regle"] }).notNull().default("mot"),
    intitule: text("intitule").notNull(),
    definition: text("definition").notNull(),
    /** Ce qu'Atlas doit en FAIRE — la colonne qui fait le travail. */
    consigne: text("consigne"),
    ordre: integer("ordre").notNull().default(0),
    actif: boolean("actif").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("termes_metier_ordre_idx").on(t.nature, t.ordre)]
);

/**
 * Ce que le patron avait dicté, et ce qu'il a finalement écrit.
 *
 * *« Comment je fais pour le nourrir et qu'il apprenne de ces erreurs ? »* —
 * le 7 août 2026. Une règle énoncée dit QUOI faire ; un exemple réel montre
 * JUSQU'OÙ.
 *
 * Rattachées à l'entreprise et isolées comme le reste : elles sont faites de
 * ses chantiers, de ses libellés et de ses prix. Elles ne se partagent jamais.
 */
export const correctionsDictee = pgTable(
  "corrections_dictee",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id").notNull(),
    chantierId: uuid("chantier_id").notNull(),
    dictee: text("dictee").notNull(),
    propose: jsonb("propose").notNull().default(sql`'[]'::jsonb`),
    retenu: jsonb("retenu").notNull().default(sql`'[]'::jsonb`),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("corrections_dictee_chantier_uk").on(t.chantierId),
    index("corrections_dictee_entreprise_idx").on(t.entrepriseId, t.updatedAt),
  ]
);

/**
 * Les grilles de prix du patron — une par nature de travail.
 *
 * *« Pour la fente, ils devraient demander la hauteur de l'arbre et son
 * diamètre, et on crée une liste de prix en fonction de la hauteur et du
 * diamètre, comme ça il n'invente rien. »* — le 8 août 2026. Le même jour, il
 * a étendu le principe à l'abattage (technique × diamètre) et à la haie (un
 * prix au mètre linéaire).
 *
 * Née vide : aucun prix n'est semé par le dépôt. Une case vide est une question
 * posée ; une case pré-remplie au jugé serait un prix inventé sur le devis d'un
 * client. Les bornes des tranches vivent dans `src/lib/grille-prix.ts`,
 * pures et éprouvables sans base.
 *
 * Isolée par entreprise, contrairement à `termes_metier` : ce sont ses prix de
 * vente, pas du vocabulaire (`docs/QUESTIONS.md` §10).
 */
export const grillePrix = pgTable(
  "grille_prix",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id").notNull(),
    /**
     * La nature du travail chiffré (migration 0027).
     *
     * Chaque nature a ses propres axes — fendage : hauteur × diamètre ;
     * abattage : technique × diamètre ; haie : une seule case au mètre.
     */
    // `dessouchage` et `grumes` ajoutés le 8 août 2026 (migration 0028), sur sa
    // réponse : « le dessouchage oui, et les grumes aussi ».
    //
    // **Liste ouverte depuis le 14 août 2026** (migration 0041) : le patron
    // ajoute ses propres travaux, et une liste fermée les aurait refusés au
    // moment où il pose son premier prix — l'erreur aurait accusé le prix. Ce
    // qui protège la table n'a pas bougé : une clé de case inconnue n'écrit
    // nulle part (`poserPrixGrille`).
    nature: text("nature").notNull().default("fendage"),
    /** La case, `h10|d40` ou `au_pied|d70` — fabriquée par `src/lib/grille-prix.ts`. */
    cellule: text("cellule").notNull(),
    prix: numeric("prix", { precision: 10, scale: 2 }).notNull(),
    /** `saisi` : posé dans les réglages. `devis` : observé sur un devis réel. */
    origine: text("origine", { enum: ["saisi", "devis"] }).notNull().default("saisi"),
    constateLe: timestamp("constate_le", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("grille_prix_cellule_uk").on(t.entrepriseId, t.nature, t.cellule)]
);

/**
 * Les tranches d'un axe, quand l'artisan a réglé les siennes (migration 0041).
 *
 * **Sa demande du 14 août 2026 :** *« je dois pouvoir ajouter ou retirer des
 * cases. »* Les huit diamètres, six hauteurs et trois façons d'abattre venaient
 * de ses devis du 8 août — mais figées dans le code depuis.
 *
 * **Cette table est VIDE tant qu'il n'a rien touché**, et c'est délibéré : les
 * valeurs de départ vivent dans `src/lib/grille-prix.ts`, où elles restent
 * discutables sans lire une requête. Les lignes n'apparaissent qu'au premier
 * geste sur un axe — on recopie alors les tranches de départ, puis on applique
 * son geste (`materialiserAxe`).
 *
 * **`retireeLe` plutôt qu'une suppression :** un retrait doit pouvoir se
 * défaire, les prix de `grille_prix` doivent survivre au retrait de leur
 * tranche, et la clé ne doit jamais pouvoir être réemployée pour une autre
 * tranche — sans quoi un prix hériterait d'une case qui n'était pas la sienne.
 */
export const tranchesGrille = pgTable(
  "tranches_grille",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id").notNull(),
    axe: text("axe", { enum: ["diametre", "hauteur", "technique"] }).notNull(),
    /** La clé écrite dans `grille_prix.cellule`. Elle ne change jamais. */
    cle: text("cle").notNull(),
    /** Borne basse EXCLUE. Une façon d'abattre porte 0 : c'est son libellé qui dit tout. */
    de: numeric("de", { precision: 10, scale: 2 }).notNull().default("0"),
    /** Borne haute INCLUSE. `null` pour la dernière tranche, ouverte. */
    a: numeric("a", { precision: 10, scale: 2 }),
    libelle: text("libelle").notNull(),
    rang: integer("rang").notNull().default(0),
    retireeLe: timestamp("retiree_le", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("tranches_grille_cle_uk").on(t.entrepriseId, t.axe, t.cle),
    index("tranches_grille_axe_idx").on(t.entrepriseId, t.axe, t.rang),
  ]
);

/**
 * Les natures de travail d'une entreprise (migration 0041).
 *
 * Même mécanique que `tranches_grille` : vide tant qu'il n'a rien touché, les
 * cinq d'origine recopiées au premier geste, et un retrait réversible.
 *
 * **Une nature ajoutée par lui n'est pas reconnue par le chiffrage**, et c'est
 * la limite du geste : `proposition-prix.ts` sait retrouver un abattage ou une
 * fente dans une dictée, pas « le broyage des branches ». Sa grille se remplit
 * et se relit ; Atlas ne la proposera pas de lui-même. L'écran le dit —
 * le lui laisser découvrir sur un devis serait pire.
 */
export const naturesGrille = pgTable(
  "natures_grille",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id").notNull(),
    cle: text("cle").notNull(),
    titre: text("titre").notNull(),
    aide: text("aide").notNull().default(""),
    axeLibelle: text("axe_libelle").notNull().default(""),
    forme: text("forme", {
      enum: ["une-case", "un-axe", "technique-diametre", "hauteur-diametre"],
    }).notNull(),
    libelleUnique: text("libelle_unique"),
    rang: integer("rang").notNull().default(0),
    retireeLe: timestamp("retiree_le", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("natures_grille_cle_uk").on(t.entrepriseId, t.cle),
    index("natures_grille_rang_idx").on(t.entrepriseId, t.rang),
  ]
);

/**
 * L'agenda extérieur d'un artisan, s'il choisit d'en relier un (migration 0032).
 *
 * **Sa décision du 9 août 2026 :** *« que l'utilisateur puisse, s'il le
 * souhaite ou non, connecter son planning à son agenda Google. »* Le
 * raccordement appartient donc à chaque entreprise, jamais à l'installation —
 * une variable d'environnement vaudrait pour tout le monde à la fois, et il n'y
 * aurait plus de « ou non ».
 *
 * **Aucun événement n'est stocké ici.** Ni intitulé, ni participant, ni heure :
 * Atlas interroge l'agenda quand il en a besoin et n'en garde rien. Ce qui
 * n'est pas stocké ne peut pas fuir, et un agenda personnel porte la vie privée
 * d'une famille.
 *
 * Les deux jetons sont **chiffrés avant écriture**
 * (`src/server/agenda/secret-au-repos.ts`) : la RLS protège d'un autre artisan,
 * pas d'une sauvegarde recopiée.
 */
export const agendasExternes = pgTable(
  "agendas_externes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id").notNull(),
    fournisseur: text("fournisseur", { enum: ["google", "apple"] }).notNull(),
    /**
     * Les identifiants de l'application chez Google, saisis par l'artisan
     * lui-même (migration 0033, sur sa demande du 9 août 2026).
     *
     * `clientId` en clair — il figure dans l'adresse de consentement que son
     * navigateur affiche. `clientSecret` chiffré : il ne suffit pas à ouvrir un
     * compte, mais il permet d'usurper l'application auprès de Google.
     */
    clientId: text("client_id"),
    clientSecret: text("client_secret"),
    redirection: text("redirection"),
    /** L'adresse du compte relié, pour que l'artisan sache LEQUEL il a branché. */
    compte: text("compte"),
    jetonAcces: text("jeton_acces"),
    jetonRafraichissement: text("jeton_rafraichissement"),
    expireAt: timestamp("expire_at", { withTimezone: true }),
    actif: boolean("actif").notNull().default(true),
    /**
     * Un raccordement qui a cessé de fonctionner doit se VOIR. Sinon l'artisan
     * croit son agenda pris en compte alors qu'Atlas est revenu, en silence, au
     * comportement qui produisait des doublons.
     */
    derniereLectureAt: timestamp("derniere_lecture_at", { withTimezone: true }),
    derniereErreur: text("derniere_erreur"),
    /**
     * Le mot de passe spécifique à l'app, chez Apple — **chiffré** (0035).
     *
     * Apple n'a pas d'équivalent au consentement de Google pour l'agenda : le
     * seul chemin est CalDAV avec ce mot de passe. **Il ouvre tout l'iCloud**,
     * mail et fichiers compris, parce qu'Apple ne sait pas le restreindre à un
     * service — d'où l'avertissement posé AVANT le champ à l'écran.
     */
    motDePasse: text("mot_de_passe"),
    /**
     * Les agendas qu'Atlas LIT, par leur adresse CalDAV.
     *
     * Plusieurs : un compte iCloud en porte souvent trois ou quatre, et être
     * pris le mardi matin ne dépend pas de celui où le rendez-vous est noté.
     * Le tableau vide vaut « tous ceux qu'on a trouvés ».
     */
    agendasLus: jsonb("agendas_lus").$type<string[]>().notNull().default([]),
    /** L'agenda où Atlas ÉCRIT ses chantiers, et son nom pour l'écran. */
    calendrierEcriture: text("calendrier_ecriture"),
    calendrierEcritureNom: text("calendrier_ecriture_nom"),
    /**
     * **Éteinte par défaut, et ce n'est pas une prudence de façade.** Écrire
     * dans l'agenda personnel de quelqu'un est une décision qui lui appartient.
     */
    ecritureActive: boolean("ecriture_active").notNull().default(false),
    /** Une écriture qui a cessé de fonctionner doit se VOIR, comme la lecture. */
    derniereEcritureAt: timestamp("derniere_ecriture_at", { withTimezone: true }),
    derniereErreurEcriture: text("derniere_erreur_ecriture"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("agendas_externes_entreprise_fournisseur_uk").on(t.entrepriseId, t.fournisseur)]
);

/**
 * Les achats du patron, et la TVA qu'il peut déduire.
 *
 * **Elle ne porte pas ses achats : elle porte la TVA de ses achats, telle
 * qu'il l'a CONFIRMÉE.** Aucune règle de déductibilité n'est encodée — elles
 * dépendent de la dépense et du véhicule, et Atlas n'a pas de source pour en
 * juger. Il additionne ce qu'il confirme, son comptable fait le tri
 * (`drizzle/0036_achats_tva.sql`).
 *
 * `tvaDeductible` est le seul montant obligatoire : un ticket de station
 * n'affiche pas toujours son total ni son taux, et refuser l'achat serait
 * perdre la TVA.
 */
export const achatsTva = pgTable("achats_tva", {
  id: uuid("id").primaryKey().defaultRandom(),
  entrepriseId: uuid("entreprise_id")
    .notNull()
    .references(() => entreprises.id, { onDelete: "cascade" }),
  /** La date de l'ACHAT, jamais celle de la saisie : c'est elle qui range la
   *  ligne dans une période. Un ticket de juillet scanné en septembre reste
   *  un achat de juillet. */
  dateAchat: date("date_achat").notNull(),
  fournisseur: text("fournisseur").notNull(),
  totalTtc: numeric("total_ttc", { precision: 12, scale: 2 }),
  tauxTva: numeric("taux_tva", { precision: 5, scale: 2 }),
  tvaDeductible: numeric("tva_deductible", { precision: 12, scale: 2 }).notNull(),
  /** Le ticket photographié, dans le stockage. `null` pour une saisie à la main. */
  photoCle: text("photo_cle"),
  /** La photo recadrée et nettoyée dans le téléphone (migration 0200). L'originale reste la pièce. */
  photoNetteCle: text("photo_nette_cle"),
  /** Chaque ligne imprimée du ticket (migration 0146), `null` pour les tickets d'avant. */
  lignesImprimees: jsonb("lignes_imprimees").$type<LigneImprimee[]>(),
  /** Par où il est entré. Sert le jour où une lecture automatique se révèle
   *  fautive : il faut pouvoir retrouver ce qui vient de la machine sans
   *  toucher à ce que le patron a écrit lui-même. */
  saisie: text("saisie", { enum: ["scan", "main"] }).notNull(),
  /** Ce qu'est l'achat (migration 0129, 13 octobre 2026). `null` : un achat
   *  d'avant ce jour, compté comme il l'était. La part qui compte se calcule
   *  dans `recuperation` (`src/lib/achat-tva.ts`) et se pose dans
   *  `tvaDeductible`, qui garde son sens. */
  nature: text("nature", { enum: ["carburant", "materiel", "repas", "hotel", "transport", "autre"] }),
  vehicule: text("vehicule", { enum: ["utilitaire", "voiture"] }),
  repas: text("repas", { enum: ["affaires", "perso"] }),
  /** Les preuves d'un repas d'affaires (BOI-TVA-DECLA-30-20-20). */
  avecQui: text("avec_qui"),
  pourquoi: text("pourquoi"),
  justificatif: boolean("justificatif"),
  /** La TVA écrite sur le ticket, celle qu'il a payée. `null` sur un achat
   *  d'avant 0129, où elle se confondait avec la part déductible. */
  tvaTicket: numeric("tva_ticket", { precision: 12, scale: 2 }),
  /** La facture d'un sous-traitant en autoliquidation (migration 0203) : sans
   *  TVA, que l'artisan doit lui-même. `totalTtc` porte alors le hors taxe, la
   *  date est celle du paiement, et `tvaAutoliquidee` la TVA due, calculée
   *  par le serveur (`achatAutoliquide`). */
  autoliquidation: boolean("autoliquidation").notNull().default(false),
  tvaAutoliquidee: numeric("tva_autoliquidee", { precision: 12, scale: 2 }),
  /** Comment il l'a payé, « Payé par » sur la feuille (migration 0250, son
   *  choix du 21 décembre 2026). `null` : non dit, un achat d'avant ou pris
   *  depuis une ligne de banque, que la ligne paie. */
  moyenPaiement: text("moyen_paiement", { enum: ["cheque", "virement", "especes", "carte"] }),
  /**
   * « Pas encore payé » (migration 0257, sa demande du 23 décembre 2026) : la
   * facture est due. Payée ensuite, `moyenPaiement` dit comment, `payeLe` quel
   * jour, et `payeNoteLe` quand il l'a dit : c'est là que son paiement se range
   * (`entreeSeuleDuTicket`). `payeCorrigeLe` : son comptable l'avait rejeté.
   */
  aPayer: boolean("a_payer").notNull().default(false),
  payeLe: date("paye_le"),
  payeNoteLe: timestamp("paye_note_le", { withTimezone: true }),
  payeCorrigeLe: timestamp("paye_corrige_le", { withTimezone: true }),
  /**
   * Une correction l'a détaché de la ligne qui l'avait écrit dans un dossier
   * arrêté (migration 0258) : il entre au dossier de cet instant, comme s'il
   * venait d'être saisi. `null` : c'est `createdAt` qui le range.
   */
  libereLe: timestamp("libere_le", { withTimezone: true }),
  /**
   * La catégorie du comptable qu'il a choisie pour le ticket entré seul
   * (migration 0247, son choix du 21 décembre 2026). Vide, il prend celle que
   * sa nature dit (`categorieProposee`). Relue par `estCleCompta`.
   */
  categorieComptable: text("categorie_comptable"),
  /** Posée par « Toujours pour ce fournisseur », et par personne (migration 0259). */
  categorieRetenue: boolean("categorie_retenue").notNull().default(false),
  /**
   * La facture déposée sur la fiche d'un fournisseur qui a fait naître cet
   * achat (migration 0248, son choix du 21 décembre 2026). La ligne de banque
   * qui la paie se relie à l'achat, jamais à elle (`joindreFactureRecue`).
   */
  factureRecueId: uuid("facture_recue_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  createdBy: uuid("created_by").references(() => users.id),
});

/**
 * « Une autre » sous « En double ? » (migration 0254, son choix B du
 * 22 décembre 2026) : deux achats qu'il a dits distincts, et la question ne
 * revient plus sur ce couple (`achatsEnDouble`). `facture_id` est celui qui la
 * porte (`porteLaQuestion`) : une facture déposée, ou le dernier saisi de deux
 * tickets.
 */
export const achatsDistincts = pgTable(
  "achats_distincts",
  {
    entrepriseId: uuid("entreprise_id").notNull(),
    factureId: uuid("facture_id").notNull(),
    autreId: uuid("autre_id").notNull(),
    ditLe: timestamp("dit_le", { withTimezone: true }).notNull().defaultNow(),
    ditPar: uuid("dit_par"),
  },
  (t) => [primaryKey({ columns: [t.entrepriseId, t.factureId, t.autreId] })]
);

// ═══════════════════════════════════════════════════════════════════════════
// Diagnostic végétal (migration 0056) — deux mondes qui ne se mélangent jamais
// ═══════════════════════════════════════════════════════════════════════════
//
// **A. La base phytosanitaire : commune, en lecture seule, SANS RLS.** Un fait
// phytosanitaire n'appartient à aucune entreprise. Même modèle que
// `cataloguePrestations` et `documentsLegaux` : aucun `entrepriseId`, et
// `GRANT SELECT` seul côté base — l'import tourne sous le rôle propriétaire.
// Une faille applicative ne peut donc pas écrire une maladie inventée dans la
// base commune de tout le monde : il n'y a pas de droit d'écriture à voler.
//
// **B. Les diagnostics : ses données, isolées par RLS**, comme tout le reste.
//
// Le raisonnement complet — et les trois colonnes qui portent la sécurité du
// module — est en tête de `drizzle/0056_diagnostic_vegetal.sql`.

export const sourcesPhyto = pgTable("sources_phyto", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(),
  organisme: text("organisme").notNull(),
  titre: text("titre").notNull(),
  url: text("url"),
  nature: text("nature", { enum: ["officielle", "scientifique", "technique", "reglementaire"] }).notNull(),
  publieeLe: date("publiee_le"),
  /** Quand on a LU la source — distinct de sa date de publication. Une page
   *  d'organisme qui bouge sans changer d'adresse ne se détecte qu'avec les deux. */
  consulteeLe: date("consultee_le").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const taxons = pgTable(
  "taxons",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    code: text("code").notNull().unique(),
    nomScientifique: text("nom_scientifique"),
    nomCommun: text("nom_commun").notNull(),
    synonymes: text("synonymes").array().notNull().default(sql`'{}'::text[]`),
    /** Beaucoup de fiches disent « les chênes » sans préciser l'espèce ; forcer
     *  une espèce là où la source n'en donne pas serait inventer. */
    rang: text("rang", { enum: ["genre", "espece", "famille", "groupe"] }).notNull().default("espece"),
    /** Sert au rapprochement quand l'essence exacte n'est pas reconnaissable. */
    port: text("port", { enum: ["feuillu", "conifere", "arbuste", "palmier", "autre"] }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("taxons_nom_commun_idx").on(t.nomCommun)]
);

export const fichesPhyto = pgTable("fiches_phyto", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(),
  nomCommun: text("nom_commun").notNull(),
  /** Nul assumé : un stress abiotique n'a pas de nom scientifique. */
  nomScientifique: text("nom_scientifique"),
  categorie: text("categorie", {
    enum: [
      "maladie",
      "champignon_lignivore",
      "champignon_autre",
      "ravageur",
      "carence",
      "stress_abiotique",
      "degat_mecanique",
    ],
  }).notNull(),
  agentCausal: text("agent_causal"),
  agentType: text("agent_type", {
    enum: ["champignon", "bacterie", "virus", "insecte", "acarien", "nematode", "abiotique", "inconnu"],
  })
    .notNull()
    .default("inconnu"),
  /** Vocabulaire fermé, partagé MOT POUR MOT avec l'observation rendue par le
   *  modèle (`src/lib/diagnostic-vegetal.ts`). C'est ce partage qui rend le
   *  rapprochement déterministe possible : deux vocabulaires auraient demandé
   *  une traduction, donc une interprétation. */
  partiesAtteintes: text("parties_atteintes").array().notNull().default(sql`'{}'::text[]`),
  periodeDebutMois: integer("periode_debut_mois"),
  periodeFinMois: integer("periode_fin_mois"),
  /** La phrase du résultat, recopiée telle quelle. Jamais reformulée. */
  explicationCourte: text("explication_courte").notNull(),
  gravite: text("gravite", { enum: ["faible", "vigilance", "importante"] }).notNull(),
  /** Dès que ce n'est pas « aucun », le résultat porte la phrase qui dit qu'une
   *  photo ne juge pas la solidité d'un arbre — phrase qui vient du CODE et non
   *  de la fiche, pour qu'elle ne puisse pas manquer si une fiche est mal remplie. */
  impactMecanique: text("impact_mecanique", { enum: ["aucun", "possible", "avere", "inconnu"] })
    .notNull()
    .default("inconnu"),
  impactMecaniqueNote: text("impact_mecanique_note"),
  risqueHumainAnimal: text("risque_humain_animal", {
    enum: ["aucun", "irritant", "toxique", "allergisant", "inconnu"],
  })
    .notNull()
    .default("inconnu"),
  risqueHumainAnimalNote: text("risque_humain_animal_note"),
  statutReglementaire: text("statut_reglementaire", {
    enum: ["aucun", "quarantaine", "lutte_obligatoire", "liste_alerte"],
  })
    .notNull()
    .default("aucun"),
  referenceReglementaire: text("reference_reglementaire"),
  /** Une fiche « impossible » ne sera JAMAIS rendue comme conclusion, quel que
   *  soit son score : c'est ce qui empêche d'affirmer depuis une photo ce
   *  qu'une photo ne montre pas. */
  diagnosticPhoto: text("diagnostic_photo", { enum: ["possible", "indicatif", "impossible"] }).notNull(),
  photosUtiles: text("photos_utiles").array().notNull().default(sql`'{}'::text[]`),
  conduiteRecommandee: text("conduite_recommandee").notNull(),
  prevention: text("prevention"),
  gestion: text("gestion"),
  /** Ne s'affiche que dans les détails, avec sa source : recommander un produit
   *  phytosanitaire engage, et l'IA n'en improvise aucun. */
  traitement: text("traitement"),
  /** Ce qui permet de RECONNAÎTRE ce problème plutôt qu'un autre. Recopié de la
   *  source, jamais reformulé — c'est ce qui rend la comparaison champ par
   *  champ possible après l'import (migration 0057). */
  criteresDiscriminants: text("criteres_discriminants").array().notNull().default(sql`'{}'::text[]`),
  /** Ce qui l'ÉCARTE. Un critère négatif ferme au lieu d'ouvrir, et vaut donc
   *  souvent mieux qu'un positif. */
  criteresExclusion: text("criteres_exclusion").array().notNull().default(sql`'{}'::text[]`),
  /** Ne sert PAS au score — ce serait interpréter — mais s'affiche. */
  facteursFavorisants: text("facteurs_favorisants").array().notNull().default(sql`'{}'::text[]`),
  /** Ce qu'il faudrait EN PLUS de la photo. Affiché quand Atlas refuse : un
   *  refus qui dit ce qui manque vaut dix fois un refus qui se tait. */
  informationsRequises: text("informations_requises").array().notNull().default(sql`'{}'::text[]`),
  /** « La détection en laboratoire est nécessaire. » Quand c'est rempli,
   *  l'écran le dit et le mot « confirmé » n'apparaît nulle part. */
  methodeConfirmation: text("methode_confirmation"),
  /** Le plafond de confiance que la SOURCE autorise. Le moteur ne le dépasse
   *  jamais, quel que soit son score. */
  certitudeMax: text("certitude_max", { enum: ["elevee", "probable", "incertaine"] })
    .notNull()
    .default("elevee"),
  /** La source déclare-t-elle elle-même que sa liste d'hôtes n'est pas close ?
   *  Si oui, un hôte hors liste redevient un doute au lieu d'une exclusion. */
  hotesNonExhaustifs: boolean("hotes_non_exhaustifs").notNull().default(false),
  /** **Seule « validee » est servie.** Une fiche en cours de saisie n'atteint
   *  jamais un chantier. Et « validee » est REFUSÉ PAR CONTRAINTE tant que
   *  `controleIntegriteOk` est faux (migration 0057). */
  niveauValidation: text("niveau_validation", { enum: ["brouillon", "en_revue", "validee"] })
    .notNull()
    .default("brouillon"),
  /** Posé par la comparaison champ par champ entre le fichier source et ce qui
   *  a réellement été écrit, dans la transaction d'import. */
  controleIntegriteOk: boolean("controle_integrite_ok").notNull().default(false),
  controleIntegriteLe: timestamp("controle_integrite_le", { withTimezone: true }),
  /** Une fixture de test porte obligatoirement un code préfixé `zz-test-`, et
   *  réciproquement — contrainte CHECK dans la migration, dans les DEUX sens.
   *  Le chemin de lecture applicatif écarte les fixtures par défaut. */
  origine: text("origine", { enum: ["reelle", "fixture_test"] }).notNull().default("reelle"),
  version: integer("version").notNull().default(1),
  sourcesAJourLe: date("sources_a_jour_le"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Une ligne par symptôme, et non un bloc de texte.
 *
 * C'est sur ces lignes que le rapprochement filtre et score. Noyées dans une
 * prose, elles auraient demandé qu'un modèle les relise à chaque diagnostic —
 * donc qu'il interprète, donc qu'il puisse se tromper au pire endroit.
 *
 * La distinction symptôme/signe compte pour le score : un symptôme est ce que
 * le végétal SUBIT, un signe est l'agent LUI-MÊME rendu visible. Un signe vaut
 * bien plus, parce qu'un symptôme se partage entre dix causes.
 */
export const symptomesPhyto = pgTable(
  "symptomes_phyto",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ficheId: uuid("fiche_id")
      .notNull()
      .references(() => fichesPhyto.id, { onDelete: "cascade" }),
    nature: text("nature", { enum: ["symptome", "signe"] }).notNull(),
    partie: text("partie").notNull(),
    motif: text("motif").notNull(),
    couleurs: text("couleurs").array().notNull().default(sql`'{}'::text[]`),
    localisations: text("localisations").array().notNull().default(sql`'{}'::text[]`),
    /** Un RANG, pas une probabilité — et le code ne le présente jamais comme
     *  un pourcentage. */
    poids: text("poids", { enum: ["cardinal", "frequent", "possible"] }).notNull().default("frequent"),
    libelle: text("libelle"),
    ordre: integer("ordre").notNull().default(0),
  },
  (t) => [index("symptomes_phyto_fiche_idx").on(t.ficheId)]
);

export const hotesPhyto = pgTable(
  "hotes_phyto",
  {
    ficheId: uuid("fiche_id")
      .notNull()
      .references(() => fichesPhyto.id, { onDelete: "cascade" }),
    taxonId: uuid("taxon_id")
      .notNull()
      .references(() => taxons.id, { onDelete: "restrict" }),
    /** `strict` est une EXCLUSION, pas un malus : la fiche ne peut pas concerner
     *  un autre hôte. C'est ce qui évite de proposer une maladie du platane sur
     *  un chêne. */
    specificite: text("specificite", { enum: ["strict", "frequent", "occasionnel"] })
      .notNull()
      .default("frequent"),
    /** L'ordre du FICHIER source, conservé tel quel.
     *
     *  Ajouté le 20 août 2026 : la relecture se faisait par ordre alphabétique
     *  de code, c'est-à-dire dans un ordre qui n'est celui d'aucun document, et
     *  le contrôle d'intégrité l'a vu du premier coup (`ARCHITECTURE.md` §138).
     *  L'ordre d'une liste d'hôtes est une information — la plaquette du DSF
     *  nomme d'abord les essences les plus touchées. */
    ordre: integer("ordre").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.ficheId, t.taxonId] })]
);

/**
 * La table qui commande la demande de photo complémentaire.
 *
 * Quand deux hypothèses arrivent au coude à coude, l'écran n'invente pas de
 * consigne : il lit `photoQuiTranche` sur la ligne qui relie les deux fiches et
 * l'affiche mot pour mot. Sans ligne, pas de relance — on refuse de conclure
 * plutôt que d'improviser.
 */
export const confusionsPhyto = pgTable(
  "confusions_phyto",
  {
    ficheId: uuid("fiche_id")
      .notNull()
      .references(() => fichesPhyto.id, { onDelete: "cascade" }),
    ficheConfondueId: uuid("fiche_confondue_id")
      .notNull()
      .references(() => fichesPhyto.id, { onDelete: "cascade" }),
    critereDifferenciant: text("critere_differenciant").notNull(),
    /** Nulle = aucune photo ne tranche, et alors on ne relance pas. */
    photoQuiTranche: text("photo_qui_tranche"),
    partieQuiTranche: text("partie_qui_tranche"),
    /** L'ordre du FICHIER source, conservé tel quel.
     *
     *  Ajouté le 20 août 2026 : la relecture se faisait par ordre alphabétique
     *  de code, c'est-à-dire dans un ordre qui n'est celui d'aucun document, et
     *  le contrôle d'intégrité l'a vu du premier coup (`ARCHITECTURE.md` §138).
     *  L'ordre d'une liste d'hôtes est une information — la plaquette du DSF
     *  nomme d'abord les essences les plus touchées. */
    ordre: integer("ordre").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.ficheId, t.ficheConfondueId] })]
);

export const fichesSources = pgTable(
  "fiches_sources",
  {
    ficheId: uuid("fiche_id")
      .notNull()
      .references(() => fichesPhyto.id, { onDelete: "cascade" }),
    sourceId: uuid("source_id")
      .notNull()
      .references(() => sourcesPhyto.id, { onDelete: "restrict" }),
    /** **La colonne qui fait tout l'intérêt de cette table.** Une fiche reliée
     *  « en gros » à trois organismes ne dit pas QUI affirme quoi : le jour où
     *  la conduite recommandée est contestée, il faut pouvoir désigner la source
     *  de CETTE ligne-là, pas la bibliographie entière. */
    champs: text("champs").array().notNull().default(sql`'{}'::text[]`),
    /** L'ordre du FICHIER source, conservé tel quel.
     *
     *  Ajouté le 20 août 2026 : la relecture se faisait par ordre alphabétique
     *  de code, c'est-à-dire dans un ordre qui n'est celui d'aucun document, et
     *  le contrôle d'intégrité l'a vu du premier coup (`ARCHITECTURE.md` §138).
     *  L'ordre d'une liste d'hôtes est une information — la plaquette du DSF
     *  nomme d'abord les essences les plus touchées. */
    ordre: integer("ordre").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.ficheId, t.sourceId] })]
);

export const imagesPhyto = pgTable(
  "images_phyto",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ficheId: uuid("fiche_id")
      .notNull()
      .references(() => fichesPhyto.id, { onDelete: "cascade" }),
    storageKey: text("storage_key"),
    /** Le chemin de la photo DANS LE DÉPÔT, tel que la fiche le déclare.
     *  `storageKey` en est dérivée à l'import et change à chaque réécriture ;
     *  celui-ci ne bouge pas — c'est lui qui dit ce qu'une clé représente.
     *  Ajouté le 20 août 2026 : le contrôle d'intégrité a montré que la base
     *  perdait cette information sans que rien ne le signale. */
    fichier: text("fichier"),
    url: text("url"),
    /** NOT NULL, et c'est le garde-fou : une photo d'organisme reprise sans
     *  droit sur l'écran d'un artisan est un risque qui ne se voit qu'une fois
     *  la mise en demeure reçue. */
    licence: text("licence").notNull(),
    credit: text("credit").notNull(),
    partie: text("partie"),
    legende: text("legende"),
    ordre: integer("ordre").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("images_phyto_fiche_idx").on(t.ficheId, t.ordre)]
);

// --- B. Ses diagnostics, isolés par RLS ------------------------------------

/**
 * Une demande de diagnostic.
 *
 * **`chantierId` est NULLABLE, et c'est une décision produit.** Sa règle du
 * 20 août 2026 : « le diagnostic doit fonctionner de manière totalement
 * autonome ; aucun chantier ne doit être nécessaire. » Même objection que pour
 * le plan d'arrosage (`ARCHITECTURE.md` §125) : un outil qui exige un chantier
 * ne sert pas en visite de devis. Le rattachement vient après, s'il le veut.
 *
 * **`resultat` est FIGÉ.** Ce qu'il a lu ce jour-là ne change pas parce qu'une
 * fiche a été corrigée depuis — sans quoi un diagnostic contesté six mois plus
 * tard deviendrait impossible à relire, au moment précis où on en a besoin.
 *
 * **`moteur`, `modele`, `versionBase` :** trois colonnes qui ne servent jamais
 * à l'écran et qui sauvent une enquête.
 */
export const diagnostics = pgTable(
  "diagnostics",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    chantierId: uuid("chantier_id"),
    statut: text("statut", {
      enum: ["en_analyse", "complement_demande", "rendu", "inconclusif", "echoue"],
    })
      .notNull()
      .default("en_analyse"),
    ficheId: uuid("fiche_id").references(() => fichesPhyto.id, { onDelete: "restrict" }),
    /** TROIS MOTS, jamais un pourcentage. Aucun modèle employé ici ne fournit
     *  de probabilité calibrée ; en afficher une serait mentir. */
    confiance: text("confiance", { enum: ["elevee", "probable", "incertaine"] }),
    taxonId: uuid("taxon_id").references(() => taxons.id, { onDelete: "set null" }),
    essenceConfiance: text("essence_confiance"),
    /** L'observation structurée rendue par le modèle. Aucune prose affichée
     *  n'en sort : elle sert au rapprochement et au diagnostic d'un diagnostic
     *  raté. */
    observation: jsonb("observation"),
    resultat: jsonb("resultat"),
    complementConsigne: text("complement_consigne"),
    complementPartie: text("complement_partie"),
    /** **Une seule relance, jamais deux** — l'invariant est aussi en base
     *  (CHECK 0..1), pour qu'il ne dépende pas du seul code. */
    complementsDemandes: integer("complements_demandes").notNull().default(0),
    moteur: text("moteur"),
    modele: text("modele"),
    versionBase: text("version_base"),
    /**
     * QUEL refus — la clé de `MOTIFS_REFUS`, tenue par une contrainte (0087).
     *
     * La clé et non la phrase : c'est elle qui permet à l'écran de dire le
     * geste propre à ce refus-là, au lieu du même pour tous. Jamais un texte
     * de modèle.
     */
    refus: text("refus", {
      enum: [
        "base_vide",
        "aucune_piste",
        "trop_faible",
        "trop_proches",
        "photo_illisible",
        "diagnostic_photo_impossible",
        "hote_incertain",
      ],
    }),
    /** Ce que le fournisseur a dit quand personne n'a regardé — une trace,
     *  pas une donnée du dépôt. Affichée en petit, pour qui dépanne. */
    panne: text("panne"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    renduAt: timestamp("rendu_at", { withTimezone: true }),
  },
  (t) => [
    index("diagnostics_entreprise_idx").on(t.entrepriseId, t.createdAt),
    foreignKey({
      columns: [t.chantierId, t.entrepriseId],
      foreignColumns: [chantiers.id, chantiers.entrepriseId],
      name: "diagnostics_chantier_entreprise_fk",
    }),
  ]
);

/**
 * Les photos d'un diagnostic.
 *
 * **`storageKey` est ANNULABLE**, comme sur `notesVocales` : la photo se purge
 * et le diagnostic lui survit — il garde son résultat, sa date et sa fiche,
 * sans garder l'image d'un jardin.
 *
 * **`exifRetire` n'est pas décoratif** : une photo de jardin porte une maison,
 * parfois un visage, et les coordonnées GPS de chez le client. La colonne
 * PROUVE le nettoyage ligne par ligne, ce qui rend le contrôle possible après
 * coup plutôt que sur parole.
 */
export const photosDiagnostic = pgTable(
  "photos_diagnostic",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    diagnosticId: uuid("diagnostic_id")
      .notNull()
      .references(() => diagnostics.id, { onDelete: "cascade" }),
    storageKey: text("storage_key"),
    mimeType: text("mime_type").notNull(),
    tailleOctets: integer("taille_octets").notNull(),
    checksum: text("checksum").notNull(),
    role: text("role", { enum: ["initiale", "complement"] }).notNull().default("initiale"),
    partieDemandee: text("partie_demandee"),
    exifRetire: boolean("exif_retire").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    purgeeLe: timestamp("purgee_le", { withTimezone: true }),
  },
  (t) => [index("photos_diagnostic_diagnostic_idx").on(t.entrepriseId, t.diagnosticId)]
);

/**
 * Ce que le moteur a envisagé, avec son score et ce qui a compté.
 *
 * **Jamais affiché.** Sa règle : « le système doit pouvoir produire plusieurs
 * hypothèses en interne, mais ne pas surcharger l'utilisateur. » Elles existent
 * pour une seule raison : le jour où un diagnostic se trompe, savoir POURQUOI.
 * Sans elles il ne resterait que le résultat — c'est-à-dire ce qui est faux,
 * sans rien pour remonter au critère fautif.
 */
export const hypothesesDiagnostic = pgTable(
  "hypotheses_diagnostic",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    diagnosticId: uuid("diagnostic_id")
      .notNull()
      .references(() => diagnostics.id, { onDelete: "cascade" }),
    ficheId: uuid("fiche_id")
      .notNull()
      .references(() => fichesPhyto.id, { onDelete: "cascade" }),
    rang: integer("rang").notNull(),
    /** Entre 0 et 1000 pour rester entier. **Ce n'est PAS une probabilité**, et
     *  il ne sort jamais à l'écran — d'où l'échelle inhabituelle, qui décourage
     *  de l'afficher comme un pourcentage. */
    score: integer("score").notNull(),
    motifs: jsonb("motifs").notNull().default(sql`'[]'::jsonb`),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("hypotheses_diagnostic_uk").on(t.diagnosticId, t.ficheId),
    index("hypotheses_diagnostic_idx").on(t.entrepriseId, t.diagnosticId, t.rang),
  ]
);

/**
 * La file de purge des photos de diagnostic.
 *
 * Copie conforme d'`audiosAPurger`, pour la raison qui l'avait fait naître :
 * une opération de maintenance sans contexte d'entreprise passe par une file
 * qui PORTE l'entreprise, jamais par un contournement de la RLS
 * (`CLAUDE.md` §4).
 *
 * `purgerLe` est calculé à l'écriture depuis une politique CONFIGURABLE
 * (`src/lib/retention-diagnostic.ts`) : aucune durée arbitraire gravée dans le
 * code.
 */
export const photosDiagnosticAPurger = pgTable(
  "photos_diagnostic_a_purger",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    photoId: uuid("photo_id")
      .notNull()
      .references(() => photosDiagnostic.id, { onDelete: "cascade" }),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    storageKey: text("storage_key").notNull(),
    purgerLe: timestamp("purger_le", { withTimezone: true }).notNull(),
    misEnFileLe: timestamp("mis_en_file_le", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("photos_diagnostic_a_purger_uk").on(t.photoId),
    index("photos_diagnostic_a_purger_echeance_idx").on(t.purgerLe),
  ]
);

// --- Échecs de connexion (migration 0062, audit C1 du 23 août 2026) ---------
//
// **La seule protection contre le bourrage qui survive à une panne de Redis.**
// Le raisonnement complet — pourquoi une empreinte plutôt que l'adresse,
// pourquoi aucune politique d'isolation ici, pourquoi le blocage est plafonné —
// vit en tête de `drizzle/0062_tentatives_connexion.sql`. La règle des paliers,
// elle, est une fonction pure : `src/lib/tentatives-connexion.ts`.
export const tentativesConnexion = pgTable("tentatives_connexion", {
  /** SHA-256 hexadécimal de l'adresse normalisée — jamais l'adresse elle-même. */
  empreinte: text("empreinte").primaryKey(),
  /** Échecs CONSÉCUTIFS : une connexion réussie efface la ligne. */
  echecs: integer("echecs").notNull().default(0),
  dernierEchecAt: timestamp("dernier_echec_at", { withTimezone: true }).notNull().defaultNow(),
  bloqueJusqua: timestamp("bloque_jusqua", { withTimezone: true }),
});

// --- Limiteur de débit en production (migration 0214, 4 décembre 2026) ------
//
// Remplace Redis. Table UNLOGGED (vidée après un arrêt brutal de la base, ce
// qui ne rouvre qu'une fenêtre de quelques minutes) : le pourquoi vit en tête
// de `drizzle/0214_limites_de_debit.sql`. Lue et écrite par
// `src/server/rate-limit/postgres.ts`, et par lui seul.
export const limitesDebit = pgTable("limites_debit", {
  /** SHA-256 hexadécimal de la clé complète, jamais la clé elle-même. */
  empreinte: text("empreinte").primaryKey(),
  compte: integer("compte").notNull(),
  /** Fin de la fenêtre, fixée par le premier essai. */
  expireA: timestamp("expire_a", { withTimezone: true }).notNull(),
});

// --- Clés d'appareil : « Ouvrir avec Face ID » (migration 0063) -------------
//
// **Aucune donnée biométrique ici.** Le visage ne quitte jamais le téléphone :
// ce qui arrive en base est une clé PUBLIQUE — de quoi vérifier une signature,
// jamais d'en produire une. Volée, elle n'ouvre rien.
//
// Le raisonnement complet — pourquoi aucune politique d'isolation, pourquoi le
// compteur ne peut pas servir de garde-fou seul — vit en tête de
// `drizzle/0063_cles_appareil.sql`. Les règles, elles, sont pures :
// `src/lib/cle-appareil.ts`.
export const clesAppareil = pgTable(
  "cles_appareil",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    utilisateurId: uuid("utilisateur_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** L'identifiant que l'authentificateur donne à sa clé, en base64url. */
    identifiantCle: text("identifiant_cle").notNull().unique(),
    /** La clé PUBLIQUE, en base64url. */
    clePublique: text("cle_publique").notNull(),
    /**
     * Le nombre de signatures annoncé par l'appareil. **Zéro est ordinaire** —
     * les clés de plateforme d'Apple n'en tiennent aucun (voir `estRejeu`).
     *
     * `mode: "number"` : la valeur reste très en deçà de ce qu'un nombre
     * JavaScript représente exactement, et un `bigint` ici obligerait chaque
     * comparaison de la règle pure à changer de type pour rien.
     */
    compteur: bigint("compteur", { mode: "number" }).notNull().default(0),
    /** « iPhone », « Mac » — deviné, renommable, et qui ne décide de RIEN. */
    nomAppareil: text("nom_appareil").notNull(),
    creeLe: timestamp("cree_le", { withTimezone: true }).notNull().defaultNow(),
    dernierUsageLe: timestamp("dernier_usage_le", { withTimezone: true }),
  },
  (t) => [index("cles_appareil_utilisateur_idx").on(t.utilisateurId)]
);

/**
 * LA PREUVE RÉCENTE — ce qui autorise un geste vraiment sensible (M11).
 *
 * **Attachée à la SESSION, jamais seulement à la personne.** Une date unique par
 * utilisateur se partagerait entre ses appareils : le patron se ré-authentifie
 * sur son iPhone, et une session volée ailleurs en profiterait dans la seconde.
 *
 * Ne porte aucun secret : ni mot de passe, ni condensat, ni assertion WebAuthn.
 * Voir `drizzle/0065_preuve_recente.sql`.
 */
export const preuvesAuthentification = pgTable(
  "preuves_authentification",
  {
    utilisateurId: uuid("utilisateur_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** L'identité de la session, telle que le jeton la porte. */
    sessionId: text("session_id").notNull(),
    prouveLe: timestamp("prouve_le", { withTimezone: true }).notNull().defaultNow(),
    /** « mot-de-passe » ou « cle-appareil » — pour le journal, jamais la décision. */
    methode: text("methode").notNull(),
  },
  (table) => [primaryKey({ columns: [table.utilisateurId, table.sessionId] })]
);

/**
 * LES SESSIONS FERMÉES — une sortie révoque la session, pas seulement son
 * cookie. Une réponse revenue après la déconnexion repose le cookie ; c'est
 * cette ligne qui le rend inerte (`drizzle/0138_sessions_fermees.sql`).
 * `atlas_app` lit et ajoute, jamais n'efface : effacer rouvrirait la session.
 */
export const sessionsFermees = pgTable("sessions_fermees", {
  /** L'identité de la session, telle que le jeton la porte. */
  sessionId: text("session_id").primaryKey(),
  utilisateurId: uuid("utilisateur_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  fermeeLe: timestamp("fermee_le", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * LE JOURNAL DES PURGES — une ligne par exécution RÉUSSIE.
 *
 * **Pourquoi elle existe** (audit final, 29 août 2026) : une purge qui ne
 * tourne plus ne se signale pas. Pas d'erreur, pas d'écran rouge, pas de
 * ralentissement — les audios s'accumulent et tout a l'air normal. Sans cette
 * trace, la question « depuis quand ? » n'a aucune réponse.
 *
 * **Rien n'est écrit quand la purge échoue.** Un horodatage posé malgré l'échec
 * dirait « tout va bien » pendant que rien n'est purgé : c'est le faux vert le
 * plus dangereux, celui qui rassure.
 *
 * Aucune donnée d'artisan ici — des dates et des compteurs. Pas de colonne
 * `entreprise_id`, donc pas de cloisonnement à poser : la purge est une
 * opération globale, comme les files qu'elle vide.
 */
export const executionsPurge = pgTable("executions_purge", {
  id: uuid("id").primaryKey().defaultRandom(),
  termineeLe: timestamp("terminee_le", { withTimezone: true }).notNull().defaultNow(),
  fichiersPurges: integer("fichiers_purges").notNull().default(0),
  audiosPurges: integer("audios_purges").notNull().default(0),
  photosPurgees: integer("photos_purgees").notNull().default(0),
  preuvesPurgees: integer("preuves_purgees").notNull().default(0),
});

/**
 * LE RETOUR D'INTERVENTION — ce que le salarié laisse en partant du chantier.
 *
 * Sa décision du 8 septembre 2026, prise sur maquette
 * (`appli/retours-d-intervention.html`). Le pourquoi de chaque colonne est dans
 * `drizzle/0080_retour_d_intervention.sql` ; ce qui suit en est le reflet.
 *
 * **Aucun montant, et c'est structurel** : un salarié ne voit pas un euro, et
 * un retour ne facture rien. Son « c'est fini » n'est PAS `terminerChantier`,
 * qui crée la facture (`ARCHITECTURE.md` §285, décision C).
 */
export const retoursIntervention = pgTable(
  "retours_intervention",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    chantierId: uuid("chantier_id")
      .notNull()
      .references(() => chantiers.id, { onDelete: "cascade" }),
    /** Qui l'a posé. NULL quand la personne a quitté l'entreprise : son départ
     *  n'efface pas la preuve du travail fait. */
    posePar: uuid("pose_par").references(() => users.id, { onDelete: "set null" }),
    poseLe: timestamp("pose_le", { withTimezone: true }).notNull().defaultNow(),
    /** Son mot, s'il en a écrit un. NULL est le cas ordinaire. */
    aSignaler: text("a_signaler"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // PLUSIEURS retours par chantier — un par soir (migration 0096, sa règle
    // du 19 septembre 2026 : « un chantier de 8 jours, il faut pouvoir faire
    // plusieurs retours d'intervention jour après jour »). L'index unique de
    // 0080 est tombé ; celui-ci sert à lire le DERNIER retour d'un chantier.
    index("retours_intervention_par_chantier_idx").on(t.chantierId, t.poseLe),
    index("retours_intervention_recents_idx").on(t.entrepriseId, t.poseLe),
  ]
);

/**
 * Les tâches d'un retour — **recopiées du devis**, jamais référencées.
 *
 * Le devis change ; un retour qui pointerait dessus raconterait un chantier qui
 * n'a pas eu lieu. Même raison que les lignes d'un passage d'entretien.
 *
 * **Celles qui n'ont pas été faites restent, à `faite = false`.** Ne garder que
 * les cochées donnerait un chantier qui paraît complet — et c'est sur cette
 * impression qu'une facture part pour un travail qui n'a pas eu lieu.
 */
export const retoursInterventionTaches = pgTable(
  "retours_intervention_taches",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    retourId: uuid("retour_id")
      .notNull()
      .references(() => retoursIntervention.id, { onDelete: "cascade" }),
    libelle: text("libelle").notNull(),
    faite: boolean("faite").notNull().default(false),
    ordre: integer("ordre").notNull().default(0),
  },
  (t) => [index("retours_intervention_taches_idx").on(t.retourId, t.ordre)]
);

/**
 * Les photos qu'un retour montre — **celles du chantier, pas des copies**.
 *
 * **C'est cette table qui les protège de la purge.** `supprimerPhoto` met la
 * clé de rangement en file (`fichiers_a_purger`) : sans la question posée ici,
 * effacer une photo depuis la pellicule du chantier détruirait le fichier que
 * le retour montre encore — des mois plus tard, sans que personne fasse le
 * lien. C'est le même piège que la reprise des photos du lot 1, dans l'autre
 * sens.
 */
export const retoursInterventionPhotos = pgTable(
  "retours_intervention_photos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    retourId: uuid("retour_id")
      .notNull()
      .references(() => retoursIntervention.id, { onDelete: "cascade" }),
    photoId: uuid("photo_id")
      .notNull()
      .references(() => photos.id, { onDelete: "cascade" }),
    ordre: integer("ordre").notNull().default(0),
  },
  (t) => [
    unique("retours_intervention_photos_uk").on(t.retourId, t.photoId),
    index("retours_intervention_photos_par_photo_idx").on(t.photoId),
  ]
);

/**
 * QUI A DÉJÀ OUVERT CE RETOUR — une ligne par lecteur.
 *
 * **Sa demande du 9 septembre 2026** : *« il faut qu’on puisse distinguer du
 * premier coup d’œil ceux pas ouverts — comme pour les SMS »*, et que la
 * pastille compte **ce qu’il n’a pas lu**, non le total.
 *
 * **Une table, et pas une colonne `vu_le` sur le retour.** Une colonne dirait
 * « vu » sans dire PAR QUI : `/termines` est ouvert au propriétaire ET au rôle
 * facturation, et la première personne qui ouvre effacerait la pastille de
 * l’autre. Le patron regarderait son téléphone le soir, ne verrait rien à lire,
 * et le retour lui serait passé sous le nez.
 */
export const retoursInterventionVus = pgTable(
  "retours_intervention_vus",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    retourId: uuid("retour_id")
      .notNull()
      .references(() => retoursIntervention.id, { onDelete: "cascade" }),
    utilisateurId: uuid("utilisateur_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    vuLe: timestamp("vu_le", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // Il rouvre le même retour trois fois dans la soirée : c’est la même
    // lecture, pas trois. Sans cette unicité la table deviendrait un journal
    // que personne n’a demandé.
    unique("retours_intervention_vus_uk").on(t.retourId, t.utilisateurId),
    index("retours_intervention_vus_par_lecteur_idx").on(t.utilisateurId, t.retourId),
  ]
);

/**
 * LES HEURES DU RETOUR DU JOUR (migration 0179), pour l'attestation fiscale de
 * ses clients : une ligne par chantier, par jour et par intervenant.
 *
 * **L'intervenant se désigne par son numéro** (lot 1, `numero_intervenant`) :
 * il ne se redonne jamais, et le patron, sans ligne d'équipe, porte le 0. Le
 * nom est celui écrit CE jour-là, ou NULL. Les règles vivent dans
 * `src/lib/heures-d-intervention.ts`.
 */
export const heuresDIntervention = pgTable(
  "heures_d_intervention",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    chantierId: uuid("chantier_id").notNull(),
    jour: date("jour").notNull(),
    intervenantNumero: integer("intervenant_numero").notNull(),
    intervenantNom: text("intervenant_nom"),
    /** 1 à 1 499 : zéro ne s'écrit pas, il efface la ligne. */
    minutes: integer("minutes").notNull(),
    posePar: uuid("pose_par").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("heures_d_intervention_uk").on(t.entrepriseId, t.chantierId, t.jour, t.intervenantNumero),
    index("heures_d_intervention_chantier_idx").on(t.entrepriseId, t.chantierId),
    foreignKey({
      columns: [t.chantierId, t.entrepriseId],
      foreignColumns: [chantiers.id, chantiers.entrepriseId],
      name: "heures_d_intervention_chantier_fk",
    }).onDelete("cascade"),
  ]
);

/**
 * LES ATTESTATIONS FISCALES ENVOYÉES (migration 0179) : une ligne par envoi,
 * jamais réécrite. L'empreinte dit ce que le papier affirmait
 * (`empreinteDeLAttestation`) : quand ce qu'Atlas compose aujourd'hui ne lui
 * ressemble plus, l'attestation est « À renvoyer ».
 */
export const attestationsFiscalesEnvoyees = pgTable(
  "attestations_fiscales_envoyees",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    clientId: uuid("client_id").notNull(),
    annee: integer("annee").notNull(),
    montant: numeric("montant", { precision: 12, scale: 2 }).notNull(),
    empreinte: text("empreinte").notNull(),
    envoyeeLe: timestamp("envoyee_le", { withTimezone: true }).notNull().defaultNow(),
    envoyeePar: uuid("envoyee_par").references(() => users.id, { onDelete: "set null" }),
  },
  (t) => [
    index("attestations_fiscales_envoyees_annee_idx").on(t.entrepriseId, t.annee, t.clientId),
    foreignKey({
      columns: [t.clientId, t.entrepriseId],
      foreignColumns: [clients.id, clients.entrepriseId],
      name: "attestations_fiscales_envoyees_client_fk",
    }).onDelete("cascade"),
  ]
);

/**
 * L'ABONNEMENT DE L'ENTREPRISE — migration 0084.
 *
 * **Les prix ne sont PAS ici.** Ils vivent dans `src/lib/abonnements.ts`, avec
 * les trois formules : une seule source, sans quoi ce que l'écran affiche et
 * ce que le prestataire débite finiraient par différer, sur le seul écran où
 * cela ne se pardonne pas.
 *
 * **Les colonnes du prestataire sont nommées « prestataire », pas « stripe ».**
 * Le jour où l'on en change, c'est le contenu qui change et non le schéma — un
 * nom de fournisseur dans une colonne finit toujours par mentir.
 */
export const abonnements = pgTable(
  "abonnements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    formule: text("formule", { enum: ["artisan", "entreprise", "illimite"] }).notNull(),
    periodicite: text("periodicite", { enum: ["mensuelle", "annuelle"] }).notNull(),
    // « essai » depuis la migration 0089 — quinze jours sans carte, puis lecture seule.
    statut: text("statut", { enum: ["essai", "actif", "impaye", "resilie"] }).notNull(),
    periodeFin: timestamp("periode_fin", { withTimezone: true }),
    /**
     * L'essai est fini parce que son entreprise l'avait déjà eu, reconnue à son
     * SIREN (migration 0195, sa décision du 23 novembre 2026) : le ruban dit
     * « Essai déjà utilisé par votre entreprise », pas « Essai terminé ».
     */
    essaiDejaPris: boolean("essai_deja_pris").notNull().default(false),
    // Migration 0199 : la carte à poser avant d'entrer (le modèle A), la fin de
    // l'essai que tient le prestataire, et la session de paiement ouverte pour
    // la carte. Voir `drizzle/0199_essai_avec_la_carte.sql`.
    carteRequise: boolean("carte_requise").notNull().default(false),
    essaiJusquAu: timestamp("essai_jusqu_au", { withTimezone: true }),
    sessionDeCarte: text("session_de_carte"),
    // Migration 0212 : l'impayé, sa mise en demeure, puis quinze jours
    // (`src/lib/impaye.ts`, CGU 14.5). La seconde ne se pose que sur un
    // e-mail réellement parti.
    impayeDepuis: timestamp("impaye_depuis", { withTimezone: true }),
    miseEnDemeureLe: timestamp("mise_en_demeure_le", { withTimezone: true }),
    annulationDemandee: boolean("annulation_demandee").notNull().default(false),
    clientPrestataire: text("client_prestataire"),
    abonnementPrestataire: text("abonnement_prestataire"),
    /**
     * Les modules souscrits (migration 0198) : `paysage` pour les outils de
     * paysage, 6 € HT par mois. Une liste, parce que d'autres viendront.
     */
    modules: text("modules").array().notNull().default(sql`'{}'::text[]`),
    // Ce qui commence à l'échéance, quand il a confirmé une descente
    // (migrations 0197 et 0198, `changementAVenir`) : la formule et son rythme
    // ensemble, ou aucun ; les modules avec eux.
    formulePrevue: text("formule_prevue", { enum: ["artisan", "entreprise", "illimite"] }),
    periodicitePrevue: text("periodicite_prevue", { enum: ["mensuelle", "annuelle"] }),
    modulesPrevus: text("modules_prevus").array(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // Un seul abonnement par entreprise : deux lignes donneraient deux
    // prélèvements et deux plafonds contradictoires.
    unique("abonnements_entreprise_uk").on(t.entrepriseId),
  ]
);

/**
 * L'OFFRE PRISE — migration 0198. Un plan d'arrosage et un diagnostic offerts,
 * une fois par entreprise, essai compris (ses réponses du 19 novembre 2026).
 * La clé primaire rend la prise atomique ; le jeton ouvre les retouches du plan
 * offert pendant 24 heures (`retoucheDuPlanOfferte`).
 */
export const offresPrises = pgTable(
  "offres_prises",
  {
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    outil: text("outil", { enum: ["arrosage", "diagnostic"] }).notNull(),
    jeton: uuid("jeton").notNull().defaultRandom(),
    priseLe: timestamp("prise_le", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ name: "offres_prises_pk", columns: [t.entrepriseId, t.outil] })]
);

/**
 * LES ÉVÉNEMENTS DÉJÀ TRAITÉS — ce qui empêche de compter deux fois le même
 * paiement.
 *
 * Stripe RÉPÈTE ses notifications tant qu'il n'a pas reçu un 200 : c'est une
 * garantie « au moins une fois », jamais « exactement une fois ». Sans cette
 * table, un réseau lent prolongerait trois fois la période payée d'un seul
 * prélèvement.
 */
/**
 * LES FACTURES D'ABONNEMENT D'ATLAS (migration 0175, `src/lib/facture-atlas.ts`).
 * Une par paiement reçu ; ni modifiable ni effaçable (droits retirés en base),
 * et retenue par l'entreprise en RESTRICT : ce sont les pièces d'Atlas.
 */
export const compteurFacturesAtlas = pgTable("compteur_factures_atlas", {
  id: smallint("id").primaryKey(),
  dernier: integer("dernier").notNull().default(0),
});

export const facturesAtlas = pgTable(
  "factures_atlas",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "restrict" }),
    rang: integer("rang").notNull(),
    numero: text("numero").notNull(),
    facturePrestataire: text("facture_prestataire").notNull(),
    emiseLe: date("emise_le").notNull(),
    periodeDebut: date("periode_debut").notNull(),
    periodeFin: date("periode_fin").notNull(),
    formule: text("formule").notNull(),
    totalHt: numeric("total_ht", { precision: 10, scale: 2 }).notNull(),
    totalTva: numeric("total_tva", { precision: 10, scale: 2 }).notNull(),
    totalTtc: numeric("total_ttc", { precision: 10, scale: 2 }).notNull(),
    acheteurNom: text("acheteur_nom").notNull(),
    acheteurAdresse: text("acheteur_adresse"),
    acheteurSiret: text("acheteur_siret"),
    acheteurNumeroTva: text("acheteur_numero_tva"),
    pdfStorageKey: text("pdf_storage_key").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("factures_atlas_rang_uk").on(t.rang),
    unique("factures_atlas_numero_uk").on(t.numero),
    unique("factures_atlas_prestataire_uk").on(t.facturePrestataire),
    index("factures_atlas_entreprise_idx").on(t.entrepriseId, t.emiseLe),
  ]
);

/**
 * Les paiements dont la facture Cause attend le SIRET ou l'adresse de
 * l'artisan, ou l'identité de Cause (migration 0279, sa réponse du
 * 28 décembre 2026). Une ligne part dans la transaction qui écrit sa facture
 * (`emettreLesFacturesEnAttente`, `emettreLaFactureDAbonnement`).
 */
export const facturesAtlasEnAttente = pgTable(
  "factures_atlas_en_attente",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "restrict" }),
    facturePrestataire: text("facture_prestataire").notNull(),
    payeeLe: date("payee_le").notNull(),
    periodeDebut: date("periode_debut").notNull(),
    periodeFin: date("periode_fin").notNull(),
    formule: text("formule").notNull(),
    formuleNom: text("formule_nom").notNull(),
    htCentimes: integer("ht_centimes").notNull(),
    tvaCentimes: integer("tva_centimes").notNull(),
    ttcCentimes: integer("ttc_centimes").notNull(),
    tauxPourcent: numeric("taux_pourcent", { precision: 5, scale: 2 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("factures_atlas_en_attente_prestataire_uk").on(t.facturePrestataire),
    index("factures_atlas_en_attente_entreprise_idx").on(t.entrepriseId, t.payeeLe),
  ]
);

/**
 * Les relances parties pour une facture Cause qui attend (migration 0280, sa
 * réponse du 28 décembre 2026, `src/lib/relances-facture-cause.ts`) : une
 * ligne par e-mail, que sa clé empêche de repartir. Ni UPDATE : une ligne se
 * retire quand son e-mail n'est pas parti, et l'heure suivante la refait.
 */
export const relancesFacturesAtlas = pgTable(
  "relances_factures_atlas",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    cle: text("cle").notNull(),
    envoyeeLe: date("envoyee_le").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("relances_factures_atlas_cle_uk").on(t.entrepriseId, t.cle)]
);

export const evenementsPaiement = pgTable(
  "evenements_paiement",
  {
    id: text("id").primaryKey(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    recuAt: timestamp("recu_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("evenements_paiement_entreprise_idx").on(t.entrepriseId, t.recuAt)]
);

// ─────────────────────────────────────────────────────────────────────────────
// LA FICHE DE SÉCURITÉ — la fiche d'intervention du décret 2021-1833, migration
// 0099. Une par chantier : elle se prépare, se signe au doigt, se transmet, et
// se garde deux ans à compter de sa signature (`src/lib/fiche-securite.ts`).
//
// **Pourquoi UNE colonne jsonb, et pas trente colonnes.** La fiche est un
// formulaire de quatre pages dont chaque case est un mot de la MSA que l'artisan
// complète des siens ; ce que le patron lit, ce n'est jamais une case isolée,
// c'est la fiche entière, sur son PDF. Rien ne se compte ni ne se trie sur une
// case : la seule lecture SQL est « la fiche de ce chantier », et « les fiches
// de ce mois ». Une colonne par case aurait figé les mots de la MSA dans le
// schéma, et le premier mot qu'il ajoute aurait demandé une migration.
export const fichesSecurite = pgTable(
  "fiches_securite",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    chantierId: uuid("chantier_id")
      .notNull()
      .references(() => chantiers.id, { onDelete: "cascade" }),
    /** Le contenu entier — `ContenuFiche` de `src/lib/fiche-securite.ts`. */
    contenu: jsonb("contenu").notNull(),
    /** La dernière étape passée avec « Suivant » : le bandeau dit « 3 sur 6 ». */
    etapeVue: integer("etape_vue").notNull().default(0),
    /** L'écran « ce que demande la loi » a été lu une fois ; il ne revient plus. */
    loiLue: boolean("loi_lue").notNull().default(false),
    /** La signature au doigt, en PNG (data URL). NULL tant qu'elle n'est pas signée. */
    signaturePng: text("signature_png"),
    signataire: text("signataire"),
    signeePar: uuid("signee_par").references(() => users.id, { onDelete: "set null" }),
    signeeLe: timestamp("signee_le", { withTimezone: true }),
    transmiseLe: timestamp("transmise_le", { withTimezone: true }),
    /** Ce que la fiche dit du chantier, arrêté à sa signature (`ChantierSigne`, migration 0266) ; se lit par `ceQueDitLaFiche`. */
    chantierSigne: jsonb("chantier_signe"),
    /** La carte imprimée, gardée à la signature (`CarteSignee`, migration 0266) ; se lit par `arretDeLaSignature`, jamais seule. */
    carteSignee: jsonb("carte_signee"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("fiches_securite_chantier_uk").on(t.chantierId),
    index("fiches_securite_signees_idx").on(t.entrepriseId, t.signeeLe),
  ]
);

// Les photos d'une fiche sont celles du chantier : cette table dit lesquelles,
// pour que `supprimerPhoto` ne mette jamais en purge un fichier qu'une fiche
// montre encore — le même piège que les retours (migration 0080).
export const fichesSecuritePhotos = pgTable(
  "fiches_securite_photos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    ficheId: uuid("fiche_id")
      .notNull()
      .references(() => fichesSecurite.id, { onDelete: "cascade" }),
    photoId: uuid("photo_id")
      .notNull()
      .references(() => photos.id, { onDelete: "cascade" }),
    ordre: integer("ordre").notNull().default(0),
  },
  (t) => [
    unique("fiches_securite_photos_uk").on(t.ficheId, t.photoId),
    index("fiches_securite_photos_par_photo_idx").on(t.photoId),
  ]
);

// Ce qui est gardé d'une fiche à l'autre, par entreprise — `MemoireDesFiches`.
// Sa règle du 21 septembre 2026 : la main d'œuvre, la trousse, les deux textes
// de la co-activité, les observations, et ses ajouts aux listes.
export const fichesSecuriteMemoire = pgTable("fiches_securite_memoire", {
  entrepriseId: uuid("entreprise_id")
    .primaryKey()
    .references(() => entreprises.id, { onDelete: "cascade" }),
  contenu: jsonb("contenu").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Les véhicules de l'entreprise — sa planche du 14 octobre 2026 (migration
 * 0131). Les règles vivent dans `src/lib/vehicules.ts`.
 *
 * Les trois papiers sont des colonnes, pas une table à part : un véhicule en a
 * trois, chacun remplacé par le suivant, et c'est le dernier qu'on montre au
 * salarié. L'ancien fichier reste dans le stockage.
 */
export const vehicules = pgTable("vehicules", {
  id: uuid("id").primaryKey().defaultRandom(),
  entrepriseId: uuid("entreprise_id")
    .notNull()
    .references(() => entreprises.id, { onDelete: "cascade" }),
  nom: text("nom").notNull(),
  plaque: text("plaque"),
  modele: text("modele"),
  ptacKg: integer("ptac_kg"),
  genre: text("genre"),
  assureur: text("assureur"),
  numeroContrat: text("numero_contrat"),
  assistance: text("assistance"),
  controleTechniqueAvant: date("controle_technique_avant"),
  pollutionAvant: date("pollution_avant"),
  contreVisiteAvant: date("contre_visite_avant"),
  /** Migration 0159 : la date limite sur laquelle il a touché « J'ai vu » (`rappelsDesVehicules`). */
  controleTechniqueVuPour: date("controle_technique_vu_pour"),
  pollutionVuPour: date("pollution_vu_pour"),
  contreVisiteVuPour: date("contre_visite_vu_pour"),
  sources: jsonb("sources").$type<SourcesVehicule>().notNull().default({}),
  carteGriseCle: text("carte_grise_cle"),
  carteGriseLe: timestamp("carte_grise_le", { withTimezone: true }),
  assuranceCle: text("assurance_cle"),
  assuranceLe: timestamp("assurance_le", { withTimezone: true }),
  controleCle: text("controle_cle"),
  controleLe: timestamp("controle_le", { withTimezone: true }),
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});

// --- Mes fournisseurs et mes partenaires (migration 0132, 19 octobre 2026) ---
// Ce qu'il PAIE, tenu à part de ce qu'il VEND (`tarifs`). La règle des marges
// et l'ordre des prix vivent dans `src/lib/prix-achat.ts`.
export const societesAchat = pgTable("societes_achat", {
  id: uuid("id").primaryKey().defaultRandom(),
  entrepriseId: uuid("entreprise_id")
    .notNull()
    .references(() => entreprises.id, { onDelete: "cascade" }),
  rubrique: text("rubrique", { enum: ["fournisseur", "partenaire"] }).notNull(),
  nom: text("nom").notNull(),
  marge: numeric("marge", { precision: 5, scale: 2 }),
  /** Migration 0133 : l'adresse où part sa liste, et le début et la fin de SON message. */
  email: text("email"),
  /** Migration 0189 : son téléphone, tapé ou lu sur son devis. */
  telephone: text("telephone"),
  debutMail: text("debut_mail"),
  finMail: text("fin_mail"),
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});

export const devisRecus = pgTable("devis_recus", {
  id: uuid("id").primaryKey().defaultRandom(),
  entrepriseId: uuid("entreprise_id")
    .notNull()
    .references(() => entreprises.id, { onDelete: "cascade" }),
  societeId: uuid("societe_id").notNull(),
  nom: text("nom").notNull(),
  fichierCle: text("fichier_cle").notNull(),
  fichierNom: text("fichier_nom"),
  nature: text("nature", { enum: ["photo", "pdf", "tableur"] }).notNull(),
  /** Migration 0139 : un devis ou une facture, rangés au même endroit. */
  genre: text("genre", { enum: ["devis", "facture"] }).notNull().default("devis"),
  totalHt: numeric("total_ht", { precision: 12, scale: 2 }),
  totalTtc: numeric("total_ttc", { precision: 12, scale: 2 }),
  /** Migration 0249 : le jour du patron, pas celui de l'horloge de la base. */
  recuLe: date("recu_le").notNull().default(sql`((now() AT TIME ZONE 'Europe/Paris')::date)`),
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});

export const prixAchat = pgTable("prix_achat", {
  id: uuid("id").primaryKey().defaultRandom(),
  entrepriseId: uuid("entreprise_id")
    .notNull()
    .references(() => entreprises.id, { onDelete: "cascade" }),
  societeId: uuid("societe_id").notNull(),
  nom: text("nom").notNull(),
  reference: text("reference"),
  unite: text("unite").notNull(),
  prixHt: numeric("prix_ht", { precision: 12, scale: 2 }).notNull(),
  /** Migration 0249 : le jour du patron, pas celui de l'horloge de la base. */
  releveLe: date("releve_le").notNull().default(sql`((now() AT TIME ZONE 'Europe/Paris')::date)`),
  source: text("source").notNull(),
  devisRecuId: uuid("devis_recu_id"),
  /** Migration 0139 : le prix qu'une facture a remplacé, montré barré. */
  prixAvant: numeric("prix_avant", { precision: 12, scale: 2 }),
  /** Migration 0273 : la ligne que ce prix a remplacée, rendue si son devis se retire. */
  remplaceId: uuid("remplace_id"),
  /** Migration 0276 : sa TVA en pour cent (« 0.00 » : sans TVA) ; `null`, elle est à donner. */
  tauxTva: numeric("taux_tva", { precision: 5, scale: 2 }),
  /** Migration 0281 : le TTC qu'il a donné (une étiquette), d'où son hors taxes est tiré ; `null`, il a été donné hors taxes. */
  prixTtc: numeric("prix_ttc", { precision: 12, scale: 2 }),
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});

export type LigneDemandeEnvoyee = { designation: string; reference: string | null; quantite: string };

export const demandesEnvoyees = pgTable("demandes_envoyees", {
  id: uuid("id").primaryKey().defaultRandom(),
  entrepriseId: uuid("entreprise_id")
    .notNull()
    .references(() => entreprises.id, { onDelete: "cascade" }),
  societeId: uuid("societe_id").notNull(),
  titre: text("titre").notNull(),
  origine: text("origine", { enum: ["devis", "arrosage"] }).notNull(),
  lignes: jsonb("lignes").$type<LigneDemandeEnvoyee[]>().notNull().default([]),
  envoyeeLe: timestamp("envoyee_le", { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * L'objectif d'une année civile (migration 0181, sa planche « Mon année » du
 * 8 novembre 2026). Le chiffre d'affaires HT est obligatoire, le bénéfice
 * facultatif. Une année neuve part SANS objectif : rien n'est recopié de l'an
 * dernier. Les bornes sont celles de `objectifValide` (`src/lib/mon-annee.ts`),
 * redites en CHECK par la migration.
 */
export const objectifsAnnee = pgTable(
  "objectifs_annee",
  {
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    annee: smallint("annee").notNull(),
    chiffreAffairesHt: numeric("chiffre_affaires_ht", { precision: 12, scale: 2 }).notNull(),
    benefice: numeric("benefice", { precision: 12, scale: 2 }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ name: "objectifs_annee_pk", columns: [t.entrepriseId, t.annee] })]
);

export const margesAchat = pgTable("marges_achat", {
  entrepriseId: uuid("entreprise_id")
    .primaryKey()
    .references(() => entreprises.id, { onDelete: "cascade" }),
  materiel: numeric("materiel", { precision: 5, scale: 2 }),
  mainOeuvre: numeric("main_oeuvre", { precision: 5, scale: 2 }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ─── Devis et factures importés (migration 0136, 22 octobre 2026) ───────────
//
// Une pièce importée vit ici, jamais dans `devis` ni dans `factures` : c'est ce
// qui la tient hors du relevé de TVA, hors de la numérotation et hors de toute
// modification (`drizzle/0136_pieces_importees.sql`).

export const envoisPieces = pgTable("envois_pieces", {
  id: uuid("id").primaryKey().defaultRandom(),
  entrepriseId: uuid("entreprise_id")
    .notNull()
    .references(() => entreprises.id, { onDelete: "cascade" }),
  nom: text("nom").notNull(),
  attendues: integer("attendues").notNull(),
  clientsCrees: uuid("clients_crees").array().notNull().default(sql`'{}'::uuid[]`),
  rangeLe: timestamp("range_le", { withTimezone: true }),
  /**
   * Ce qu'un tableau a écrit dans des cases VIDES de fiches déjà là (migration
   * 0154), pour qu'« Annuler » les vide à nouveau si personne n'y a touché.
   */
  casesCompletees: jsonb("cases_completees")
    .$type<{ clientId: string; champ: "adresse" | "telephone"; valeur: string }[]>()
    .notNull()
    .default(sql`'[]'::jsonb`),
  /**
   * Le client depuis la fiche duquel l'import a été ouvert (migration 0177) :
   * tout ce que l'envoi apporte se range chez lui. `null` : un import de Vos
   * clients, rangé par les noms lus.
   */
  clientId: uuid("client_id"),
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const STATUTS_PIECE_IMPORTEE = ["a_lire", "en_lecture", "lue", "a_verifier", "rangee"] as const;

export const piecesImportees = pgTable("pieces_importees", {
  id: uuid("id").primaryKey().defaultRandom(),
  entrepriseId: uuid("entreprise_id")
    .notNull()
    .references(() => entreprises.id, { onDelete: "cascade" }),
  envoiId: uuid("envoi_id").notNull(),
  empreinte: text("empreinte").notNull(),
  /** `null` : une ligne de tableau, sans PDF (migration 0154). */
  fichierCle: text("fichier_cle"),
  fichierNom: text("fichier_nom"),
  statut: text("statut", { enum: STATUTS_PIECE_IMPORTEE }).notNull().default("a_lire"),
  lectureCommenceeLe: timestamp("lecture_commencee_le", { withTimezone: true }),
  genre: text("genre", { enum: ["devis", "facture"] }),
  numero: text("numero"),
  jour: date("jour"),
  montantTtc: numeric("montant_ttc", { precision: 12, scale: 2 }),
  /**
   * Le total HT lu sur la pièce (migration 0181). NULL : pas lu, jamais déduit
   * du TTC, dont le taux de TVA varie (10 %, 20 %). En franchise, le document
   * porte « TVA non applicable, art. 293 B » et le HT est le total à payer.
   */
  montantHt: numeric("montant_ht", { precision: 12, scale: 2 }),
  /** Le HT d'une pièce importée avant lui a été cherché une fois (`chercherLesHt`). */
  htChercheLe: timestamp("ht_cherche_le", { withTimezone: true }),
  nomLu: text("nom_lu"),
  /** Le titre lu dans la colonne « Objet » d'un tableau (migration 0154). */
  objet: text("objet"),
  /** L'adresse de son chantier, quand elle n'est pas celle du client (migration 0154). */
  adresseChantier: text("adresse_chantier"),
  /** Ce que la lecture d'un PDF a trouvé du client et du lieu des travaux (migration 0156). */
  adresseLue: text("adresse_lue"),
  telephoneLu: text("telephone_lu"),
  chantierLu: text("chantier_lu"),
  /**
   * Quand l'objet d'un PDF a été cherché (migration 0161) : un PDF importé
   * avant la lecture de l'objet se relit UNE fois, à l'ouverture de sa fiche.
   */
  objetChercheLe: timestamp("objet_cherche_le", { withTimezone: true }),
  /**
   * Quand le sens de la pièce a été vérifié (migration 0243) : une photo rangée
   * couchée par l'ancien `photoEnPdf` se réécrit debout UNE fois
   * (`redresserLesPiecesCouchees`).
   */
  sensVerifieLe: timestamp("sens_verifie_le", { withTimezone: true }),
  clientId: uuid("client_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ─── Ma banque — migration 0140, ses choix du 23 octobre 2026 ────────────────

/**
 * La banque reliée à l'entreprise, et la date où l'accord finit.
 *
 * Une par entreprise : relier à nouveau remplace. La session ne vaut rien sans
 * la clé de l'application, qui ne quitte pas le serveur (`server/banque`).
 */
export const liaisonsBancaires = pgTable("liaisons_bancaires", {
  id: uuid("id").primaryKey().defaultRandom(),
  entrepriseId: uuid("entreprise_id")
    .notNull()
    .references(() => entreprises.id, { onDelete: "cascade" }),
  prestataire: text("prestataire", { enum: ["enable_banking"] }).notNull().default("enable_banking"),
  sessionId: text("session_id").notNull(),
  comptes: text("comptes").array().notNull(),
  banque: text("banque"),
  accordJusquAu: timestamp("accord_jusqu_au", { withTimezone: true }).notNull(),
  luLe: timestamp("lu_le", { withTimezone: true }),
  // La profondeur réellement lue (0153) : NULL avant la première lecture réussie.
  historiqueJours: integer("historique_jours"),
  // Le refus de la banque pour la période plus profonde, NULL si elle a tout accepté.
  historiqueRefus: text("historique_refus"),
  // Le refus de la dernière tentative (0157), NULL quand elle a réussi : `luLe`
  // est posé avant l'appel, il ne dit pas si la lecture a abouti.
  lectureRefusee: text("lecture_refusee"),
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Un virement reçu sur le compte relié, et la réponse du patron.
 *
 * **La facture proposée n'est pas ici** : elle se recalcule à chaque lecture
 * contre les factures en attente du moment (`lib/rapprochement-bancaire.ts`).
 * `factureId` est celle à laquelle il a dit OUI, `paiementId` le règlement que
 * ce oui a noté — de quoi annuler.
 */
export const virementsRecus = pgTable("virements_recus", {
  id: uuid("id").primaryKey().defaultRandom(),
  entrepriseId: uuid("entreprise_id")
    .notNull()
    .references(() => entreprises.id, { onDelete: "cascade" }),
  cle: text("cle").notNull(),
  jour: date("jour").notNull(),
  montant: numeric("montant", { precision: 12, scale: 2 }).notNull(),
  payeur: text("payeur"),
  libelle: text("libelle").notNull().default(""),
  etat: text("etat", { enum: ["nouveau", "confirme", "ecarte"] }).notNull().default("nouveau"),
  factureId: uuid("facture_id"),
  paiementId: uuid("paiement_id").references(() => paiementsFacture.id, { onDelete: "set null" }),
  /**
   * Vrai : le « oui » a relié la ligne à un règlement que le patron avait déjà
   * noté (un chèque remis, une carte versée), sans en noter un nouveau
   * (migration 0236). Le défaire garde ce règlement.
   */
  rattache: boolean("rattache").notNull().default(false),
  reponduAt: timestamp("repondu_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * La plateforme agréée de l'entreprise (migration 0169, `ARCHITECTURE.md` §555).
 *
 * **Le secret ne se lit qu'en clair dans le serveur, au moment de déposer**
 * (`src/server/repositories/plateforme-facture.ts`) : il ouvre le compte de
 * facturation de l'artisan. `identifiant` vide : le secret est un jeton d'accès.
 */
export const liaisonsPlateformes = pgTable("liaisons_plateformes", {
  id: uuid("id").primaryKey().defaultRandom(),
  entrepriseId: uuid("entreprise_id")
    .notNull()
    .references(() => entreprises.id, { onDelete: "cascade" }),
  plateforme: text("plateforme", { enum: ["pennylane"] }).notNull(),
  identifiant: text("identifiant"),
  secretChiffre: text("secret_chiffre").notNull(),
  etat: text("etat", { enum: ["reliee", "coupee"] }).notNull().default("reliee"),
  coupeeLe: timestamp("coupee_le", { withTimezone: true }),
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * LA LIAISON AVEC L'URSSAF pour l'avance immédiate (migration 0180,
 * `ARCHITECTURE.md` §577). Une par entreprise. **Les deux codes sont chiffrés
 * au repos** (domaine « urssaf ») et ne se lisent en clair que dans le serveur,
 * au moment d'appeler l'Urssaf (`src/server/repositories/avance-immediate.ts`).
 */
export const liaisonsUrssaf = pgTable("liaisons_urssaf", {
  id: uuid("id").primaryKey().defaultRandom(),
  entrepriseId: uuid("entreprise_id")
    .notNull()
    .unique("liaisons_urssaf_une_par_entreprise")
    .references(() => entreprises.id, { onDelete: "cascade" }),
  clientIdChiffre: text("client_id_chiffre").notNull(),
  clientSecretChiffre: text("client_secret_chiffre").notNull(),
  idTiersFacturation: text("id_tiers_facturation").notNull(),
  codeNature: text("code_nature").notNull(),
  relieeLe: timestamp("reliee_le", { withTimezone: true }).notNull().defaultNow(),
  relieePar: uuid("reliee_par").references(() => users.id, { onDelete: "set null" }),
});

/**
 * L'INSCRIPTION D'UN CLIENT À L'URSSAF (migration 0180). **Ni IBAN ni BIC** :
 * ils partent à l'Urssaf et ne se gardent pas. La date de naissance, si :
 * chaque demande de paiement la porte.
 */
export const inscriptionsUrssaf = pgTable(
  "inscriptions_urssaf",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    clientId: uuid("client_id").notNull(),
    idClientUrssaf: text("id_client_urssaf").notNull(),
    dateNaissance: date("date_naissance").notNull(),
    etat: text("etat", { enum: ["en_attente", "inscrit"] }).notNull().default("en_attente"),
    etatLe: timestamp("etat_le", { withTimezone: true }).notNull().defaultNow(),
    demandeeLe: timestamp("demandee_le", { withTimezone: true }).notNull().defaultNow(),
    lueLe: timestamp("lue_le", { withTimezone: true }),
    inscritePar: uuid("inscrite_par").references(() => users.id, { onDelete: "set null" }),
  },
  (t) => [
    unique("inscriptions_urssaf_un_par_client").on(t.entrepriseId, t.clientId),
    foreignKey({
      columns: [t.clientId, t.entrepriseId],
      foreignColumns: [clients.id, clients.entrepriseId],
      name: "inscriptions_urssaf_client_fk",
    }).onDelete("cascade"),
  ]
);

/**
 * LA DEMANDE DE PAIEMENT D'UNE FACTURE À L'URSSAF (migration 0180). Une par
 * facture, écrite dans la transaction qui l'arrête ; l'étape est relue chez
 * l'Urssaf à l'ouverture de la facture et de Terminés.
 */
export const demandesUrssaf = pgTable(
  "demandes_urssaf",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    factureId: uuid("facture_id").notNull(),
    idDemandePaiement: text("id_demande_paiement").notNull(),
    etape: text("etape", {
      enum: ["integree", "en-attente-du-client", "validee", "refusee", "prelevee", "impayee", "versee", "annulee", "recouvree", "inconnue"],
    })
      .notNull()
      .default("integree"),
    libelleUrssaf: text("libelle_urssaf"),
    envoyeeLe: timestamp("envoyee_le", { withTimezone: true }).notNull().defaultNow(),
    etapeLe: timestamp("etape_le", { withTimezone: true }).notNull().defaultNow(),
    valideeLe: date("validee_le"),
    lueLe: timestamp("lue_le", { withTimezone: true }),
    montantVerse: numeric("montant_verse", { precision: 12, scale: 2 }),
    verseeLe: date("versee_le"),
    paiementId: uuid("paiement_id"),
    envoyeePar: uuid("envoyee_par").references(() => users.id, { onDelete: "set null" }),
  },
  (t) => [
    unique("demandes_urssaf_une_par_facture").on(t.entrepriseId, t.factureId),
    unique("demandes_urssaf_id_uk").on(t.entrepriseId, t.idDemandePaiement),
    index("demandes_urssaf_a_relire_idx").on(t.entrepriseId, t.etape),
    foreignKey({
      columns: [t.factureId, t.entrepriseId],
      foreignColumns: [factures.id, factures.entrepriseId],
      name: "demandes_urssaf_facture_fk",
    }).onDelete("cascade"),
  ]
);

/** Une facture déposée sur la plateforme, et ce que la plateforme en a dit (0169). */
export const transmissionsFactures = pgTable("transmissions_factures", {
  id: uuid("id").primaryKey().defaultRandom(),
  entrepriseId: uuid("entreprise_id")
    .notNull()
    .references(() => entreprises.id, { onDelete: "cascade" }),
  factureId: uuid("facture_id").notNull(),
  plateforme: text("plateforme", { enum: ["pennylane"] }).notNull(),
  fluxId: text("flux_id").notNull(),
  etat: text("etat", { enum: ["en_cours", "transmise", "refusee"] }).notNull().default("en_cours"),
  raison: text("raison"),
  deposeeLe: timestamp("deposee_le", { withTimezone: true }).notNull().defaultNow(),
  lueLe: timestamp("lue_le", { withTimezone: true }),
});

// ─── Pour mon comptable — migration 0142, sa remarque du 24 octobre 2026 ─────

/**
 * Chaque ligne du relevé, entrées ET sorties, gardée au fil des lectures.
 *
 * Distincte de `virementsRecus`, qui porte une question au patron et son
 * « oui » ; une sortie n'a pas de réponse. Le montant est toujours positif,
 * `sens` dit de quel côté il va (`drizzle/0142_mouvements_bancaires.sql`).
 */
export const mouvementsBancaires = pgTable("mouvements_bancaires", {
  id: uuid("id").primaryKey().defaultRandom(),
  entrepriseId: uuid("entreprise_id")
    .notNull()
    .references(() => entreprises.id, { onDelete: "cascade" }),
  cle: text("cle").notNull(),
  jour: date("jour").notNull(),
  montant: numeric("montant", { precision: 12, scale: 2 }).notNull(),
  sens: text("sens", { enum: ["entree", "sortie"] }).notNull(),
  contrepartie: text("contrepartie"),
  libelle: text("libelle").notNull().default(""),
  /**
   * Ce qui justifie la ligne (migration 0143). Vide : elle attend sa pièce.
   * Une ligne « ticket » dont le ticket a été effacé se lit « à justifier » :
   * l'effacement délie sans réécrire la justification.
   */
  justification: text("justification", { enum: ["ticket", "facture", "ticket_perdu", "motif", "facture_hors_atlas"] }),
  achatId: uuid("achat_id"),
  factureRecueId: uuid("facture_recue_id"),
  motif: text("motif", { enum: ["fournisseur", "salaire", "loyer", "impots", "pret", "perso", "remboursement", "aide", "entre_comptes", "especes"] }),
  /**
   * La facture faite hors d'Atlas qui justifie un virement reçu (migration
   * 0150) : son fichier, sa forme, et le total LU dessus. Vides sinon.
   */
  pieceCle: text("piece_cle"),
  pieceNature: text("piece_nature", { enum: ["photo", "pdf"] }),
  pieceTotal: numeric("piece_total", { precision: 12, scale: 2 }),
  /** La TVA que sa comptable a lue sur la pièce d'une ligne dont aucun achat ne porte les chiffres (migration 0259). */
  tvaLue: numeric("tva_lue", { precision: 12, scale: 2 }),
  reliePar: text("relie_par", { enum: ["atlas", "patron"] }),
  justifieLe: timestamp("justifie_le", { withTimezone: true }),
  /**
   * La catégorie que le patron a CHOISIE pour la ligne (migration 0200). Vide,
   * elle prend celle que sa pièce dit (`categorieProposee`). Relue par
   * `estCleCompta` : la liste vit dans `src/lib/categories-comptables.ts`.
   */
  categorieComptable: text("categorie_comptable"),
  /** Posée par « Toujours pour ce fournisseur », et par personne (migration 0259). */
  categorieRetenue: boolean("categorie_retenue").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ─── Pour mon comptable — migration 0144, ses choix du 24 octobre 2026 ───────

/**
 * Un dossier arrêté par le patron, à la date qu'il a choisie : son PDF, son
 * empreinte, et jusqu'à quand il est gardé. **L'application ne peut ni le
 * réécrire ni l'effacer** : la base ne lui donne que SELECT et INSERT.
 */
export const dossiersComptables = pgTable("dossiers_comptables", {
  id: uuid("id").primaryKey().defaultRandom(),
  entrepriseId: uuid("entreprise_id")
    .notNull()
    .references(() => entreprises.id, { onDelete: "cascade" }),
  du: date("du").notNull(),
  au: date("au").notNull(),
  fichierCle: text("fichier_cle").notNull(),
  tailleOctets: integer("taille_octets").notNull(),
  empreinte: text("empreinte").notNull(),
  /** L'Excel et le FEC d'import, rangés au même instant que le PDF (migration 0200). Vides pour un dossier d'avant. */
  excelCle: text("excel_cle"),
  fecCle: text("fec_cle"),
  gardeJusquAu: date("garde_jusqu_au").notNull(),
  arretePar: uuid("arrete_par").references(() => users.id),
  arreteLe: timestamp("arrete_le", { withTimezone: true }).notNull().defaultNow(),
  /** Rangé en écrivant chaque achat par sa pièce (migration 0245) ; `null` : sous la règle d'avant, où un ticket n'entrait que par sa ligne de banque. */
  achatsParLaPiece: boolean("achats_par_la_piece"),
  /** Les numéros de compte et le régime du jour de l'arrêt (migration 0258) ; `null` : arrêté avant elle. */
  reglages: jsonb("reglages").$type<ReglagesDuDossier>(),
  /** Le numéro que ses fichiers donnent à chaque entrée, par son identifiant (migration 0258) ; `null` : arrêté avant elle. */
  pieces: jsonb("pieces").$type<PiecesDuDossier>(),
  /** Le premier instant où quelqu'un a emporté un de ses fichiers (migration 0259) ; `null` : personne ne les a, une correction y entre encore. */
  sortiLe: timestamp("sorti_le", { withTimezone: true }),
});

/**
 * La version d'un dossier arrêté refaite avec ses corrections, avant que
 * quiconque ait emporté l'originale (migration 0259) : une seule, à sa sortie,
 * jamais réécrite. L'arrêté garde ses fichiers à lui.
 */
export const dossiersRefaits = pgTable("dossiers_refaits", {
  dossierId: uuid("dossier_id").primaryKey(),
  entrepriseId: uuid("entreprise_id")
    .notNull()
    .references(() => entreprises.id, { onDelete: "cascade" }),
  fichierCle: text("fichier_cle").notNull(),
  tailleOctets: integer("taille_octets").notNull(),
  empreinte: text("empreinte").notNull(),
  excelCle: text("excel_cle").notNull(),
  fecCle: text("fec_cle").notNull(),
  /** Une correction saisie jusque-là est dans ces fichiers. */
  composeLe: timestamp("compose_le", { withTimezone: true }).notNull(),
});

/** « Toujours pour ce fournisseur » (migration 0259) : la catégorie que prendront ses prochains tickets. */
export const categoriesRetenues = pgTable(
  "categories_retenues",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    /** Le nom qu'on compare (`nomDeFournisseur`) ; `fournisseur` est celui qu'on montre. */
    cle: text("cle").notNull(),
    fournisseur: text("fournisseur").notNull(),
    categorie: text("categorie").notNull(),
    /** Le nom de la comptable qui l'a demandé. */
    retenuePar: text("retenue_par").notNull(),
    retenueLe: timestamp("retenue_le", { withTimezone: true }).notNull().defaultNow(),
    /** La ligne de banque ou le ticket dont la correction l'a demandé. */
    ligneId: uuid("ligne_id").notNull(),
  },
  (t) => [unique("categories_retenues_ligne_uk").on(t.entrepriseId, t.ligneId), index("categories_retenues_cle_idx").on(t.entrepriseId, t.cle)]
);

/** Le bilan rendu par le comptable, rangé avec son dossier. */
export const bilansComptables = pgTable("bilans_comptables", {
  id: uuid("id").primaryKey().defaultRandom(),
  entrepriseId: uuid("entreprise_id")
    .notNull()
    .references(() => entreprises.id, { onDelete: "cascade" }),
  dossierId: uuid("dossier_id").notNull(),
  fichierCle: text("fichier_cle").notNull(),
  fichierNom: text("fichier_nom"),
  nature: text("nature", { enum: ["photo", "pdf"] }).notNull(),
  tailleOctets: integer("taille_octets").notNull(),
  empreinte: text("empreinte").notNull(),
  ajoutePar: uuid("ajoute_par").references(() => users.id),
  ajouteLe: timestamp("ajoute_le", { withTimezone: true }).notNull().defaultNow(),
});

/** Les liens privés donnés au comptable, par empreinte de jeton (migration 0145). */
export const envoisComptable = pgTable("envois_comptable", {
  id: uuid("id").primaryKey().defaultRandom(),
  entrepriseId: uuid("entreprise_id")
    .notNull()
    .references(() => entreprises.id, { onDelete: "cascade" }),
  dossierId: uuid("dossier_id").notNull(),
  jetonEmpreinte: text("jeton_empreinte").notNull().unique(),
  creePar: uuid("cree_par").references(() => users.id),
  creeLe: timestamp("cree_le", { withTimezone: true }).notNull().defaultNow(),
  expireLe: timestamp("expire_le", { withTimezone: true }).notNull(),
});

/**
 * Valider ou rejeter, ligne par ligne, posé par le comptable (migration 0145).
 * Il vise une ligne de banque ou un ticket entré seul au dossier, l'un ou
 * l'autre et jamais les deux (migration 0246).
 */
export const verdictsComptable = pgTable("verdicts_comptable", {
  id: uuid("id").primaryKey().defaultRandom(),
  entrepriseId: uuid("entreprise_id")
    .notNull()
    .references(() => entreprises.id, { onDelete: "cascade" }),
  dossierId: uuid("dossier_id").notNull(),
  mouvementId: uuid("mouvement_id"),
  achatId: uuid("achat_id"),
  verdict: text("verdict", { enum: ["valide", "rejete"] }).notNull(),
  note: text("note"),
  avaitValide: boolean("avait_valide").notNull().default(false),
  ligneJustifieeLe: timestamp("ligne_justifiee_le", { withTimezone: true }),
  poseLe: timestamp("pose_le", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * L'attestation que le comptable signe sur son lien (migration 0151, sa planche
 * du 27 octobre 2026) : sa conclusion, qui il est, les comptes faits au serveur
 * et le PDF signé. **Jamais réécrite** : la base ne rend que `vu_le`.
 */
export const attestationsComptable = pgTable("attestations_comptable", {
  id: uuid("id").primaryKey().defaultRandom(),
  entrepriseId: uuid("entreprise_id")
    .notNull()
    .references(() => entreprises.id, { onDelete: "cascade" }),
  dossierId: uuid("dossier_id").notNull(),
  conclusion: text("conclusion", { enum: ["conforme", "reserves", "non_conforme"] }).notNull(),
  observations: text("observations"),
  lignes: integer("lignes").notNull(),
  validees: integer("validees").notNull(),
  rejetees: integer("rejetees").notNull(),
  signataireNom: text("signataire_nom").notNull(),
  signataireFonction: text("signataire_fonction", { enum: ["expert_comptable", "comptable", "autre"] }).notNull(),
  signataireSociete: text("signataire_societe").notNull(),
  signataireOrdre: text("signataire_ordre"),
  signataireSiren: text("signataire_siren"),
  signataireAdresse: text("signataire_adresse"),
  signataireEmail: text("signataire_email").notNull(),
  signataireTelephone: text("signataire_telephone"),
  fichierCle: text("fichier_cle").notNull(),
  tailleOctets: integer("taille_octets").notNull(),
  empreinte: text("empreinte").notNull(),
  signeLe: timestamp("signe_le", { withTimezone: true }).notNull().defaultNow(),
  vuLe: timestamp("vu_le", { withTimezone: true }),
});

/**
 * Le comptable renvoie le dossier à corriger (migration 0152, sa planche du
 * 27 octobre 2026) : le geste seul, son mot et son adresse. Les lignes à
 * reprendre sont ses rejets. **Jamais réécrit** : la base ne rend que `vu_le`.
 */
export const retoursComptable = pgTable("retours_comptable", {
  id: uuid("id").primaryKey().defaultRandom(),
  entrepriseId: uuid("entreprise_id")
    .notNull()
    .references(() => entreprises.id, { onDelete: "cascade" }),
  dossierId: uuid("dossier_id").notNull(),
  message: text("message"),
  email: text("email"),
  rejetees: integer("rejetees").notNull(),
  renvoyeLe: timestamp("renvoye_le", { withTimezone: true }).notNull().defaultNow(),
  vuLe: timestamp("vu_le", { withTimezone: true }),
});

/**
 * Les crédits IA du mois : ce qu'une entreprise a dépensé, en micro-euros
 * estimés (`drizzle/0148_consommation_ia.sql`, `src/lib/credits-ia.ts`).
 */
export const consommationIa = pgTable(
  "consommation_ia",
  {
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    mois: date("mois").notNull(),
    microeuros: bigint("microeuros", { mode: "number" }).notNull().default(0),
    misAJourLe: timestamp("mis_a_jour_le", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.entrepriseId, t.mois] })]
);


/**
 * Une idée pour l'appli (migration 0170, sa planche du 5 novembre 2026) :
 * l'artisan la dit, l'éditeur la range. **Deux lecteurs** : l'entreprise, sous
 * l'isolation ordinaire, et l'éditeur, par `withEditeur`. Le nom de l'auteur et
 * celui de son entreprise sont figés ici, pour que l'éditeur n'ait jamais à
 * lire `users` ni `entreprises`.
 */
export const idees = pgTable("idees", {
  id: uuid("id").primaryKey().defaultRandom(),
  entrepriseId: uuid("entreprise_id")
    .notNull()
    .references(() => entreprises.id, { onDelete: "cascade" }),
  auteurId: uuid("auteur_id").references(() => users.id, { onDelete: "set null" }),
  auteurNom: text("auteur_nom").notNull(),
  auteurRole: text("auteur_role", { enum: ["proprietaire", "facturation", "commercial", "salarie"] }).notNull(),
  entrepriseNom: text("entreprise_nom").notNull(),
  texte: text("texte").notNull(),
  etat: text("etat", { enum: ["envoyee", "prevue", "pas_prevue", "faite"] }).notNull().default("envoyee"),
  reponse: text("reponse"),
  envoyeeLe: timestamp("envoyee_le", { withTimezone: true }).notNull().defaultNow(),
  traiteeLe: timestamp("traitee_le", { withTimezone: true }),
});

/** Les jours où l'éditeur a été prévenu d'une idée : une date, rien d'autre (0170). */
export const ideesAlertes = pgTable("idees_alertes", {
  jour: date("jour").primaryKey(),
  envoyeeLe: timestamp("envoyee_le", { withTimezone: true }).notNull().defaultNow(),
});

// --- Les dossiers du plan d'arrosage (migration 0193) ----------------------

/**
 * Un dossier de plans d'arrosage, à un nom qu'il choisit (sa demande du
 * 21 novembre 2026, `ARCHITECTURE.md` §599). Le client est FACULTATIF : l'outil
 * sert en visite de devis, avant que le client existe (§125) ; relié, le
 * dossier part avec l'effacement du client.
 *
 * **Supprimer, c'est OUBLIER** (`oublieLe`) : le nom et le lien partent, le
 * calcul reste cinq ans (sa réponse 2, `docs/arrosage-dossiers.md`).
 */
export const dossiersArrosage = pgTable(
  "dossiers_arrosage",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    nom: text("nom"),
    clientId: uuid("client_id"),
    oublieLe: timestamp("oublie_le", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("dossiers_arrosage_id_entreprise_uk").on(t.id, t.entrepriseId),
    index("dossiers_arrosage_entreprise_idx").on(t.entrepriseId, t.updatedAt),
    index("dossiers_arrosage_client_idx").on(t.clientId),
    foreignKey({
      columns: [t.clientId, t.entrepriseId],
      foreignColumns: [clients.id, clients.entrepriseId],
      name: "dossiers_arrosage_client_fk",
    }),
  ]
);

/**
 * Un plan enregistré : une VERSION, jamais écrasée. `saisie` refait le plan,
 * `resultat` est ce que le serveur a calculé ce jour-là et ne se recalcule
 * jamais pour être revu. `versionCalcul` et `modele` ne servent jamais à
 * l'écran : ils sauvent une enquête, comme dans `diagnostics`.
 */
export const plansArrosage = pgTable(
  "plans_arrosage",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    dossierId: uuid("dossier_id").notNull(),
    version: integer("version").notNull(),
    saisie: jsonb("saisie").$type<SaisieDuPlan>().notNull(),
    resultat: jsonb("resultat").$type<PlanFige>().notNull(),
    empreinte: text("empreinte").notNull(),
    resume: text("resume").notNull(),
    photoCle: text("photo_cle"),
    pdfCle: text("pdf_cle"),
    versionCalcul: text("version_calcul").notNull(),
    modele: text("modele"),
    enregistrePar: uuid("enregistre_par").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("plans_arrosage_version_uk").on(t.dossierId, t.version),
    index("plans_arrosage_dossier_idx").on(t.dossierId, t.version),
    foreignKey({
      columns: [t.dossierId, t.entrepriseId],
      foreignColumns: [dossiersArrosage.id, dossiersArrosage.entrepriseId],
      name: "plans_arrosage_dossier_fk",
    }).onDelete("cascade"),
  ]
);

/**
 * La file des dossiers oubliés à effacer, cinq ans après (migration 0193). Le
 * travail de fond emprunte l'entreprise qu'elle porte : la RLS n'est pas
 * contournée. Des identifiants et une date, aucune donnée d'artisan.
 */
export const dossiersArrosageAPurger = pgTable(
  "dossiers_arrosage_a_purger",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    dossierId: uuid("dossier_id").notNull(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    purgerLe: timestamp("purger_le", { withTimezone: true }).notNull(),
    misEnFileLe: timestamp("mis_en_file_le", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("dossiers_arrosage_a_purger_uk").on(t.dossierId),
    index("dossiers_arrosage_a_purger_echeance_idx").on(t.purgerLe),
    foreignKey({
      columns: [t.dossierId, t.entrepriseId],
      foreignColumns: [dossiersArrosage.id, dossiersArrosage.entrepriseId],
      name: "dossiers_arrosage_a_purger_dossier_fk",
    }).onDelete("cascade"),
  ]
);

/**
 * L'accès permanent du comptable (migration 0231) : un par comptable et par
 * entreprise, par son e-mail. Retirer pose `retireLe`, qui coupe tout.
 */
export const accesComptables = pgTable(
  "acces_comptables",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    nom: text("nom").notNull(),
    invitePar: uuid("invite_par").references(() => users.id, { onDelete: "set null" }),
    inviteLe: timestamp("invite_le", { withTimezone: true }).notNull().defaultNow(),
    retireLe: timestamp("retire_le", { withTimezone: true }),
    retirePar: uuid("retire_par").references(() => users.id, { onDelete: "set null" }),
    /** Son dernier passage chez ce client, et la fin de la séance d'avant (migration 0251, `passage-du-comptable.ts`). */
    dernierPassage: timestamp("dernier_passage", { withTimezone: true }),
    passagePrecedent: timestamp("passage_precedent", { withTimezone: true }),
  },
  (t) => [unique("acces_comptables_id_entreprise_uk").on(t.id, t.entrepriseId)]
);

/** Le code de connexion du comptable, par empreinte HMAC (migration 0231). */
export const codesComptables = pgTable("codes_comptables", {
  email: text("email").primaryKey(),
  empreinte: text("empreinte").notNull(),
  expireLe: timestamp("expire_le", { withTimezone: true }).notNull(),
  essais: integer("essais").notNull().default(0),
  envois: integer("envois").notNull().default(1),
  dernierEnvoi: timestamp("dernier_envoi", { withTimezone: true }).notNull().defaultNow(),
  creeLe: timestamp("cree_le", { withTimezone: true }).notNull().defaultNow(),
});

/** Les sessions du comptable, par empreinte de jeton (migration 0231). */
export const sessionsComptables = pgTable("sessions_comptables", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull(),
  jetonEmpreinte: text("jeton_empreinte").notNull().unique(),
  ouverteLe: timestamp("ouverte_le", { withTimezone: true }).notNull().defaultNow(),
  /** Aucune échéance (sa décision du 14 décembre 2026) : seule la déconnexion la ferme. */
  fermeeLe: timestamp("fermee_le", { withTimezone: true }),
});

/** Chaque connexion et chaque fichier téléchargé par le comptable (migration 0231). */
export const journalComptable = pgTable(
  "journal_comptable",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entrepriseId: uuid("entreprise_id")
      .notNull()
      .references(() => entreprises.id, { onDelete: "cascade" }),
    accesId: uuid("acces_id").notNull(),
    quoi: text("quoi", { enum: ["connexion", "telechargement"] }).notNull(),
    fichier: text("fichier"),
    le: timestamp("le", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("journal_comptable_entreprise_idx").on(t.entrepriseId, t.le),
    foreignKey({
      columns: [t.accesId, t.entrepriseId],
      foreignColumns: [accesComptables.id, accesComptables.entrepriseId],
      name: "journal_comptable_acces_fk",
    }).onDelete("cascade"),
  ]
);
