// OÙ VIVENT LES FICHIERS D'ATLAS — la liste, à un seul endroit.
//
// ─────────────────────────────────────────────────────────────────────────────
// **POURQUOI CE FICHIER EXISTE.**
//
// Atlas range ses octets dans un stockage objet (S3), et la base ne garde que
// la CLÉ qui y mène. Les colonnes de `COLONNES_OBJET` portent une de ces
// clés. Personne ne peut deviner cette liste : ni PostgreSQL, ni l'hébergeur, ni
// un outil de sauvegarde. C'est la seule chose, dans tout le sujet
// « sauvegarde », que le produit doit savoir à la place de sa machine.
//
// **Ce que ça sert, concrètement.** Une base restaurée et un stockage restauré
// ne sont pas la même chose : l'un peut avancer sans l'autre. Une facture dont
// le PDF a disparu, une photo dont la ligne a disparu — les deux se voient en
// comparant cette liste au contenu du stockage, et par aucun autre moyen.
//
// ─────────────────────────────────────────────────────────────────────────────
// **CE QUI EST DÉLIBÉRÉMENT EN DEHORS.**
//
// `src/server/repositories/export-entreprise.ts` tient sa propre liste, plus
// courte, et ce n'est PAS un doublon : elle répond à une autre question —
// « qu'est-ce qui appartient à CETTE entreprise et part dans son archive ? ».
// Celle-ci répond à « qu'est-ce qu'Atlas a posé dans le stockage, tout compris,
// y compris ce qui n'appartient à personne en particulier ? ».
//
// Les deux divergent, et la divergence est **connue et mesurée** (27 août 2026) :
// l'export d'une entreprise n'emporte ni son logo, ni les photos de ses tickets
// de caisse, alors que les lignes `achats_tva`, elles, partent. C'est un défaut
// de l'export, relevé pendant le lot Sauvegarde et laissé tel quel — le corriger
// touche au RGPD et à la portabilité, pas à la sauvegarde. Il est écrit dans
// `TODO.md`. **Ne pas le « réparer » en alignant les deux listes ici** : elles
// ne répondent pas à la même question, et les fondre ferait perdre celle-ci.

/** Une colonne qui porte la clé d'un objet rangé dans le stockage. */
export type ColonneObjet = {
  /** La table, telle qu'elle s'appelle en base. */
  table: string;
  /** La colonne, telle qu'elle s'appelle en base. */
  colonne: string;
  /**
   * Ce que l'objet EST, en français, pour que le rapport se lise.
   * Sert aussi de libellé quand un fichier manque à l'appel.
   */
  quoi: string;
  /**
   * **Une absence est-elle NORMALE ?**
   *
   * C'est le champ qui empêche le contrôle de crier au loup. L'audio d'une
   * note vocale disparaît sept jours après sa transcription — c'est la purge,
   * c'est voulu, et faire rougir un contrôle dessus reviendrait à interdire la
   * purge. Une facture sans son PDF, elle, n'est jamais normale.
   */
  absenceNormale: boolean;
  /** Pourquoi l'absence est normale — vide quand elle ne l'est pas. */
  raisonAbsence?: string;
  /** Vrai quand la colonne est un `jsonb` qui range ses clés sous « cle », à n'importe quelle profondeur. */
  dansUnJson?: true;
  /**
   * Vrai quand la colonne recopie la clé d'un fichier que l'entreprise porte
   * encore : effacer la ligne n'emporte pas le fichier, ou la purge
   * l'enlèverait sous elle.
   */
  copie?: true;
};

/**
 * Les colonnes, dans l'ordre où on les lit dans `schema.ts`.
 *
 * **Cette liste se vérifie contre le schéma**, elle ne se maintient pas à la
 * main : `scripts/test-objets-stockes.ts` relit `schema.ts` et refuse toute
 * colonne portant une clé qui ne figurerait pas ici. Une colonne neuve ajoutée
 * un jour de hâte fait donc rougir la batterie, plutôt que de disparaître
 * silencieusement des contrôles de sauvegarde.
 */
export const COLONNES_OBJET: readonly ColonneObjet[] = [
  {
    table: "entreprises",
    colonne: "logo_storage_key",
    quoi: "le logo de l'entreprise",
    absenceNormale: true,
    raisonAbsence: "une entreprise n'est pas obligée d'avoir un logo",
  },
  // L'image propre du fond de page (migration 0227, 9 décembre 2026).
  {
    table: "entreprises",
    colonne: "fond_storage_key",
    quoi: "l'image du fond de page",
    absenceNormale: true,
    raisonAbsence: "le fond de page porte son logo tant qu'il ne lui en a pas donné une autre",
  },
  {
    table: "equipes",
    colonne: "photo_storage_key",
    quoi: "la photo d'un salarié",
    absenceNormale: true,
    raisonAbsence: "un salarié n'est pas obligé d'avoir une photo",
  },
  // Les images de l'allure de la facture, et celles des réglages pas encore
  // validés (migration 0253).
  {
    table: "allures_documents",
    colonne: "reglages",
    quoi: "un logo ou un fond de la facture, ou d'un réglage à valider",
    absenceNormale: false,
    dansUnJson: true,
  },
  {
    table: "logos_documents",
    colonne: "storage_key",
    quoi: "un logo ajouté à côté du sien",
    absenceNormale: false,
  },
  {
    table: "membres_entreprise",
    colonne: "photo_storage_key",
    quoi: "la photo d'un compte qui n'est relié à aucun salarié",
    absenceNormale: true,
    raisonAbsence: "personne n'est obligé d'avoir une photo",
  },
  {
    table: "notes_vocales",
    colonne: "storage_key",
    quoi: "l'audio d'une note vocale",
    absenceNormale: true,
    raisonAbsence:
      // **Tant que le planificateur n'est pas branché, cette absence ne peut PAS
      // venir de la purge** — elle ne tourne pas (voir docs/DEPLOIEMENT-PURGE.md).
      // Le dire, parce que ce contrôle de cohérence s'appuyait sur une raison qui
      // n'existait pas encore, et tolérait donc une absence pour un motif faux.
      "purgé sept jours après transcription réussie (RETENTION.audioApresTranscriptionJours) — " +
      "tant que le planificateur de purge n'est pas branché, une absence vient d'autre chose",
  },
  {
    table: "photos",
    colonne: "storage_key",
    quoi: "une photo de chantier",
    absenceNormale: false,
  },
  {
    table: "fichiers_a_purger",
    colonne: "storage_key",
    quoi: "un objet en attente de purge",
    absenceNormale: true,
    raisonAbsence: "la file peut nommer un objet déjà retiré par une purge précédente",
  },
  {
    table: "entreprises",
    colonne: "attestation_decennale_cle",
    quoi: "l'attestation d'assurance décennale déposée",
    absenceNormale: true,
    raisonAbsence: "une entreprise dont les travaux ne relèvent pas de la décennale n'en dépose pas",
  },
  // Le logo des services à la personne, sur l'attestation fiscale (migration
  // 0178, 8 novembre 2026).
  {
    table: "entreprises",
    colonne: "sap_logo_cle",
    quoi: "le logo des services à la personne",
    absenceNormale: true,
    raisonAbsence: "seule une entreprise de services à la personne qui l'a déposé en porte un",
  },
  {
    table: "devis",
    colonne: "entreprise_attestation_decennale_cle",
    copie: true,
    quoi: "l'attestation décennale jointe à un devis",
    absenceNormale: true,
    raisonAbsence: "un devis d'avant la migration 0121, ou d'une entreprise sans décennale, n'en porte pas",
  },
  {
    table: "factures",
    colonne: "entreprise_attestation_decennale_cle",
    copie: true,
    quoi: "l'attestation décennale jointe à une facture",
    absenceNormale: true,
    raisonAbsence: "même raison que le devis",
  },
  {
    table: "devis",
    colonne: "pdf_storage_key",
    quoi: "le PDF d'un devis envoyé",
    absenceNormale: true,
    raisonAbsence: "un devis en brouillon n'a pas encore de PDF",
  },
  {
    table: "audios_a_purger",
    colonne: "storage_key",
    quoi: "un audio en attente de purge",
    absenceNormale: true,
    raisonAbsence: "même raison que la file des fichiers",
  },
  {
    table: "factures",
    colonne: "pdf_storage_key",
    quoi: "le PDF d'une facture",
    absenceNormale: true,
    raisonAbsence: "une facture en brouillon n'a pas encore de PDF",
  },
  {
    table: "envois_factures",
    colonne: "pdf_storage_key",
    quoi: "l'exemplaire acquitté d'une facture partie",
    // Rangé AVANT la ligne qui le désigne, dans la même transaction (0141) :
    // une clé posée sans son fichier est une perte, jamais un état normal.
    // Nulle, la colonne veut dire « le lien sert la facture d'origine ».
    absenceNormale: false,
  },
  {
    table: "envois_devis",
    colonne: "pdf_signe_cle",
    quoi: "l'exemplaire signé en ligne d'un devis",
    // Rangé AVANT la ligne qui le désigne, dans la même transaction (0182) :
    // une clé posée sans son fichier est une perte. Nulle, la colonne veut dire
    // « rien n'est signé, le lien sert le devis de l'envoi ».
    absenceNormale: false,
  },
  {
    table: "avoirs",
    colonne: "pdf_storage_key",
    quoi: "le PDF d'un avoir",
    // Un avoir naît avec son PDF, dans la même transaction (NOT NULL) :
    // l'absence de son fichier est une perte, jamais un état normal.
    absenceNormale: false,
  },
  {
    table: "factures_d_acompte",
    colonne: "pdf_storage_key",
    quoi: "le PDF d'une facture d'acompte",
    // Elle naît avec son PDF, dans la même transaction (NOT NULL, 0256).
    absenceNormale: false,
  },
  {
    table: "achats_tva",
    colonne: "photo_cle",
    quoi: "la photo d'un ticket de caisse",
    absenceNormale: true,
    raisonAbsence: "un achat peut être saisi à la main, sans photo",
  },
  // Le ticket recadré et nettoyé dans le téléphone, à côté de sa photo (migration 0200).
  {
    table: "achats_tva",
    colonne: "photo_nette_cle",
    quoi: "le ticket de caisse recadré et nettoyé comme un scan",
    absenceNormale: true,
    raisonAbsence: "un ticket saisi à la main, d'avant le 25 novembre 2026, ou que le téléphone n'a pas trouvé avec assurance, n'en a pas",
  },
  // La facture faite hors d'Atlas jointe à un virement reçu (migration 0150).
  {
    table: "mouvements_bancaires",
    colonne: "piece_cle",
    quoi: "la facture photographiée ou en PDF qui justifie un virement",
    absenceNormale: true,
    raisonAbsence: "seul un virement justifié par une facture jointe en porte une",
  },
  // Les trois papiers d'un véhicule (migration 0131, 14 octobre 2026).
  {
    table: "vehicules",
    colonne: "carte_grise_cle",
    quoi: "la carte grise d'un véhicule",
    absenceNormale: true,
    raisonAbsence: "un véhicule peut être rempli à la main, sans papier déposé",
  },
  {
    table: "vehicules",
    colonne: "assurance_cle",
    quoi: "l'assurance d'un véhicule",
    absenceNormale: true,
    raisonAbsence: "même raison que la carte grise",
  },
  {
    table: "vehicules",
    colonne: "controle_cle",
    quoi: "le procès-verbal de contrôle technique d'un véhicule",
    absenceNormale: true,
    raisonAbsence: "même raison que la carte grise",
  },
  // La facture d'abonnement qu'Atlas émet à l'artisan, en Factur-X (migration
  // 0175, 6 novembre 2026, `src/lib/facture-atlas.ts`).
  {
    table: "factures_atlas",
    colonne: "pdf_storage_key",
    quoi: "la facture d'abonnement que Cause a émise à l'artisan",
    // Elle naît avec son PDF (NOT NULL) et se garde dix ans : son absence est une perte.
    absenceNormale: false,
  },
  // Le fichier d'un devis reçu d'un fournisseur (migration 0132, 19 octobre 2026).
  {
    table: "devis_recus",
    colonne: "fichier_cle",
    quoi: "le devis reçu d'un fournisseur ou d'un partenaire",
    // Un devis reçu naît avec son fichier (NOT NULL) : son absence est une perte.
    absenceNormale: false,
  },
  // Le PDF d'un devis ou d'une facture importés d'un autre logiciel
  // (migration 0136, 22 octobre 2026).
  {
    table: "pieces_importees",
    colonne: "fichier_cle",
    quoi: "un devis ou une facture importés d'un autre logiciel",
    // Une pièce importée en PDF naît avec son fichier : son absence est une
    // perte. Une ligne de tableau n'en a aucun (NULL, migration 0154), et une
    // clé vide n'est pas relevée (`requeteDesCles`).
    absenceNormale: false,
  },
  // Le dossier du comptable rangé et son bilan (migration 0144, 24 octobre
  // 2026). Gardés dix ans, ils naissent avec leur fichier (NOT NULL) : leur
  // absence est une perte, et c'est le dossier même qu'on remet au comptable.
  {
    table: "dossiers_comptables",
    colonne: "fichier_cle",
    quoi: "le dossier justifié remis au comptable, en PDF",
    absenceNormale: false,
  },
  // Son Excel et son FEC d'import, rangés avec lui (migration 0200, 25 novembre 2026).
  {
    table: "dossiers_comptables",
    colonne: "excel_cle",
    quoi: "le dossier justifié remis au comptable, en Excel",
    absenceNormale: true,
    raisonAbsence: "un dossier rangé avant le 25 novembre 2026 n'a que son PDF",
  },
  {
    table: "dossiers_comptables",
    colonne: "fec_cle",
    quoi: "le FEC d'import du dossier justifié",
    absenceNormale: true,
    raisonAbsence: "un dossier rangé avant le 25 novembre 2026 n'a que son PDF",
  },
  // La version refaite avec ses corrections (migration 0259) : celle qui part, une fois composée.
  { table: "dossiers_refaits", colonne: "fichier_cle", quoi: "le dossier justifié refait avec ses corrections, en PDF", absenceNormale: false },
  { table: "dossiers_refaits", colonne: "excel_cle", quoi: "le dossier justifié refait avec ses corrections, en Excel", absenceNormale: false },
  { table: "dossiers_refaits", colonne: "fec_cle", quoi: "le FEC d'import du dossier refait avec ses corrections", absenceNormale: false },
  {
    table: "bilans_comptables",
    colonne: "fichier_cle",
    quoi: "le bilan rendu par le comptable",
    absenceNormale: false,
  },
  // L'attestation signée par le comptable (migration 0151, 27 octobre 2026) :
  // elle naît avec son PDF (NOT NULL), son absence est une perte.
  {
    table: "attestations_comptable",
    colonne: "fichier_cle",
    quoi: "l'attestation signée par le comptable",
    absenceNormale: false,
  },
  {
    table: "images_phyto",
    colonne: "storage_key",
    quoi: "une image de fiche phytosanitaire",
    absenceNormale: true,
    raisonAbsence: "la clé est dérivée à l'import et change à chaque réécriture",
  },
  {
    table: "photos_diagnostic",
    colonne: "storage_key",
    quoi: "une photo de diagnostic végétal",
    absenceNormale: true,
    raisonAbsence: "purgée après le délai de rétention du diagnostic",
  },
  {
    table: "photos_diagnostic_a_purger",
    colonne: "storage_key",
    quoi: "une photo de diagnostic en attente de purge",
    absenceNormale: true,
    raisonAbsence: "même raison que les autres files",
  },
  // Un dossier d'arrosage OUBLIÉ perd ses deux clés dans la transaction même
  // qui met ses fichiers à la purge (`oublierDesDossiersDans`) : une clé
  // présente sans son objet n'a jamais d'excuse.
  {
    table: "plans_arrosage",
    colonne: "photo_cle",
    quoi: "la photo du croquis d'un plan d'arrosage enregistré",
    absenceNormale: false,
  },
  {
    table: "plans_arrosage",
    colonne: "pdf_cle",
    quoi: "le PDF archivé d'un plan d'arrosage enregistré",
    absenceNormale: false,
  },
] as const;

/**
 * Les colonnes dont l'absence d'objet est une VRAIE anomalie.
 *
 * C'est sur celles-là qu'un contrôle de cohérence a le droit de rougir. Sur les
 * autres, il compte et il dit — il n'accuse pas.
 */
export function colonnesOuUneAbsenceEstGrave(): ColonneObjet[] {
  return COLONNES_OBJET.filter((c) => !c.absenceNormale);
}

/**
 * Les colonnes dont le fichier part avec sa ligne, quand un compte fermé
 * s'efface : sans cela il resterait sur le disque sans plus rien qui le nomme.
 * Les images d'un `jsonb` se relèvent à part (`imagesDesAllures`).
 */
export function fichiersQuiPartentAvec(table: string): string[] {
  return COLONNES_OBJET.filter((c) => c.table === table && !c.copie && !c.dansUnJson).map((c) => c.colonne);
}

/**
 * La requête qui relève toutes les clés d'une colonne.
 *
 * Écrite ici plutôt que dans le script qui l'exécute : le nom de table et de
 * colonne vient de cette liste et de nulle part ailleurs, ce qui interdit
 * l'injection par construction — aucune de ces chaînes ne vient d'un
 * utilisateur.
 */
export function requeteDesCles(c: ColonneObjet): string {
  if (c.dansUnJson) {
    return `SELECT DISTINCT trouvee #>> '{}' AS cle FROM ${c.table}, jsonb_path_query(${c.colonne}, 'strict $.**.cle', silent => true) AS trouvee`;
  }
  return `SELECT ${c.colonne} AS cle FROM ${c.table} WHERE ${c.colonne} IS NOT NULL AND ${c.colonne} <> ''`;
}
