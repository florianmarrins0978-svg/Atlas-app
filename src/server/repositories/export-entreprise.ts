import { eq, getTableColumns, sql } from "drizzle-orm";
import { withEntreprise } from "../db/with-entreprise";
import { sortirLesDossiers } from "../dossier-comptable";
import { lireLesDossiersArretes } from "./dossiers-comptables";
import { estTranscriptionSimulee } from "../ai/providers/transcription/dev";
import { etatTranscription, transcriptionDisponible } from "@/lib/etat-transcription";
import {
  absencesEquipe,
  joursTravaillesCorriges,
  acomptesDevis,
  audiosAPurger,
  brouillonsInformations,
  chantiers,
  creneauxChantier,
  fichesSecurite,
  fichesSecuritePhotos,
  fichesSecuriteMemoire,
  clients,
  devis,
  documents,
  entrepriseCompteurs,
  entreprises,
  envoisDevis,
  acceptationsDefaites,
  envoisFactures,
  envoisFacturesDAcompte,
  facturesDAcompte,
  correctionsDictee,
  grillePrix,
  agendasExternes,
  equipes,
  equipesDuChantier,
  prestationsEntretien,
  passagesEntretien,
  lignesPassage,
  naturesGrille,
  paiementsFacture,
  avoirs,
  contratsEntretien,
  envoisDatesContrat,
  facturesNonPayees,
  reglementsRetires,
  journalDesPaiements,
  cloturesDuJournal,
  attestationsCaisse,
  tranchesGrille,
  factures,
  fragmentsDocuments,
  historiquePrix,
  leconsPrix,
  lignesDevis,
  lignesFacture,
  lignesPrix,
  lignesPrixPrestations,
  materiel,
  membresEntreprise,
  achatsTva,
  achatsDistincts,
  notesVocales,
  diagnostics,
  photosDiagnostic,
  photosDiagnosticAPurger,
  hypothesesDiagnostic,
  parametresChiffrage,
  photos,
  precisionsChantier,
  prestations,
  propositionsIa,
  messagesAssistant,
  rappelsVus,
  retoursIntervention,
  heuresDIntervention,
  attestationsFiscalesEnvoyees,
  liaisonsUrssaf,
  inscriptionsUrssaf,
  demandesUrssaf,
  retoursInterventionTaches,
  retoursInterventionPhotos,
  retoursInterventionVus,
  abonnements,
  evenementsPaiement,
  tarifs,
  motsCatalogue,
  vehicules,
  societesAchat,
  prixAchat,
  devisRecus,
  demandesEnvoyees,
  margesAchat,
  envoisPieces,
  piecesImportees,
  liaisonsBancaires,
  virementsRecus,
  liaisonsPlateformes,
  transmissionsFactures,
  facturesAtlas,
  objectifsAnnee,
  offresPrises,
  logosDocuments,
  alluresDocuments,
  accesComptables,
  journalComptable,
  ecrituresCorrectives,
  rectifications,
  mouvementsBancaires,
  dossiersComptables,
  dossiersRefaits,
  categoriesRetenues,
  bilansComptables,
  envoisComptable,
  verdictsComptable,
  attestationsComptable,
  retoursComptable,
  consommationIa,
  dossiersArrosage,
  dossiersArrosageAPurger,
  plansArrosage,
} from "../db/schema";
import type { Ctx } from "./context";
import { imagesDesAllures } from "./allures-documents";
import { rangerLesFichiers, type FichierARanger } from "@/lib/rangement-sauvegarde";
import { jourIso } from "@/lib/jour";

// La banque reliée, moins ce qui en ouvre la lecture (voir la requête).
const liaisonSansSession = Object.fromEntries(Object.entries(getTableColumns(liaisonsBancaires)).filter(([nom]) => nom !== "sessionId"));
// Sa plateforme de facture électronique, moins son secret (voir la requête).
const plateformeSansSecret = Object.fromEntries(Object.entries(getTableColumns(liaisonsPlateformes)).filter(([nom]) => nom !== "secretChiffre"));
// Sa liaison avec l'Urssaf, moins ses deux codes (voir la requête).
const urssafSansCodes = Object.fromEntries(
  Object.entries(getTableColumns(liaisonsUrssaf)).filter(([nom]) => nom !== "clientIdChiffre" && nom !== "clientSecretChiffre")
);

// Emporter ses données, sans demander la permission à personne.
//
// **Ce n'est pas l'export RGPD.** `donnees-client.ts` sort les données D'UN
// CLIENT pour répondre à une demande d'accès. Ici c'est l'inverse : TOUT ce que
// l'entreprise possède, pour que le patron puisse le remettre ailleurs — chez
// un hébergeur, sur une autre machine, ou simplement le garder.
//
// **Pourquoi ce n'est pas un `pg_dump`.** Un `pg_dump` exige le rôle
// propriétaire de la base, un terminal, et la connaissance de la commande. Le
// patron n'a ni l'un ni les autres, et n'a pas à les avoir : il a un téléphone.
// Cette fonction passe par `withEntreprise`, donc par l'isolation ordinaire —
// aucun privilège en plus, aucune brèche ouverte pour faire une sauvegarde.
//
// **Conséquence à assumer :** l'export ne contient que ce que l'isolation
// laisse voir. C'est exactement ce qu'on veut ici — mais cela veut dire qu'il
// ne remplace pas une sauvegarde d'administration pour restaurer la base
// entière, plusieurs entreprises comprises (voir PRODUCTION_BACKUP_RESTORE.md).

/** Version du format écrite dans le fichier — un relecteur futur saura quoi attendre. */
export const VERSION_FORMAT_EXPORT = 1;

export type ExportEntreprise = {
  versionFormat: number;
  exporteLe: string;
  entrepriseId: string;
  /** Une clé par table, dans l'ordre des dépendances (parents avant enfants). */
  tables: Record<string, Record<string, unknown>[]>;
  /** Nombre de lignes par table — se lit d'un coup d'œil sans dérouler le fichier. */
  compte: Record<string, number>;
  /** Fichiers rattachés, à joindre à l'archive. */
  fichiers: FichierAJoindre[];
};

export type FichierAJoindre = {
  storageKey: string;
  /** D'où vient ce fichier, pour le retrouver dans les données. */
  origine: FichierARanger["origine"];
  /**
   * Où il se range dans l'archive : `fichiers/<client>/<chantier>/Photos/…`.
   * Écrit ici, à côté de la clé, pour qu'une reprise sache relier l'un à
   * l'autre (`src/lib/rangement-sauvegarde.ts`).
   */
  chemin: string;
};

/**
 * Toutes les données de l'entreprise, plus la liste des fichiers à joindre.
 *
 * Les octets des photos et des PDF ne sont PAS lus ici : les tenir tous en
 * mémoire ferait tomber le serveur sur un compte un peu fourni. La route qui
 * appelle cette fonction les lit un par un, au fil de l'écriture de l'archive.
 */
export async function exporterEntreprise(
  ctx: Ctx,
  maintenant: Date = new Date()
): Promise<ExportEntreprise> {
  // Son archive emporte ses dossiers arrêtés : ce que sa comptable y a corrigé y entre d'abord.
  await sortirLesDossiers(ctx);
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    // L'isolation filtre déjà par entreprise. Le filtre explicite est répété
    // parce qu'une table dont la politique serait un jour oubliée renverrait
    // alors les données des autres — et un export est précisément l'endroit où
    // cela ne se verrait pas.
    const e = ctx.entrepriseId;

    const [
      entreprise,
      compteurs,
      membres,
      lesClients,
      lesChantiers,
      lesPrestations,
      leMateriel,
      lesNotes,
      lesPhotos,
      lesAchatsTva,
      lesTarifs,
      lesLignesPrix,
      lesLiaisonsPrestations,
      lesDevis,
      lesLignesDevis,
      lesAcomptesDevis,
      lHistorique,
      lesLecons,
      lesParametres,
      lesDocuments,
      lesFragments,
      lesBrouillons,
      lesPropositions,
      lesPrecisions,
      lesEnvois,
      lesAcceptationsDefaites,
      lesAudiosAPurger,
      lesFactures,
      lesLignesFacture,
      lesEnvoisFactures,
      lesCorrections,
      laGrillePrix,
      lesAgendas,
      lesEquipes,
      sesEquipesDeChantier,
      sesAbsences,
      sesJoursCorriges,
      sesTranches,
      sesNatures,
      lesReglements,
      lesAvoirs,
      lesNonPayees,
      lesRetires,
      leJournal,
      sesClotures,
      leControle,
      sesAttestations,
      sesContrats,
      sesEnvoisDeDates,
      sonModeleEntretien,
      sesPassages,
      sesLignesPassage,
      sesMotsCatalogue,
      sesDiagnostics,
      sesPhotosDiagnostic,
      sesHypotheses,
      sesPhotosAPurger,
      sesEchangesAssistant,
      sesRappelsRanges,
      sesRetours,
      sesTachesDeRetour,
      sesPhotosDeRetour,
      sesRetoursLus,
      sonAbonnement,
      sesEvenementsDePaiement,
      sesCreneauxPoses,
      sesFichesDeSecurite,
      sesPhotosDeFiche,
      saMemoireDesFiches,
      sesVehicules,
      sesSocietesAchat,
      sesDevisRecus,
      sesPrixAchat,
      sesDemandes,
      sesMarges,
      sesEnvoisDePieces,
      sesPiecesImportees,
      saBanqueReliee,
      sesVirementsRecus,
      sesMouvementsBancaires,
      saPlateformeReliee,
      sesTransmissions,
      sesDossiersComptables,
      sesDossiersRefaits,
      sesCategoriesRetenues,
      sesBilansComptables,
      sesEnvoisAuComptable,
      sesVerdictsDuComptable,
      sesAttestationsDuComptable,
      sesRetoursDuComptable,
      saConsommationIA,
      sesFacturesAtlas,
      sesObjectifs,
      sesHeures,
      sesAttestationsFiscales,
      saLiaisonUrssaf,
      sesInscriptionsUrssaf,
      sesDemandesUrssaf,
      sesDossiersArrosage,
      sesPlansArrosage,
      sesDossiersAPurger,
      sesOffresPrises,
      sesLogos,
      sesAllures,
      lesImagesDesAllures,
      sesAccesComptables,
      sonJournalComptable,
      sesAnnulations,
      sesRectifications,
      sesFacturesDAcompte,
      sesEnvoisDeFacturesDAcompte,
      sesAchatsDistincts,
    ] = await Promise.all([
      tx.select().from(entreprises).where(eq(entreprises.id, e)),
      tx.select().from(entrepriseCompteurs).where(eq(entrepriseCompteurs.entrepriseId, e)),
      tx.select().from(membresEntreprise).where(eq(membresEntreprise.entrepriseId, e)),
      tx.select().from(clients).where(eq(clients.entrepriseId, e)),
      tx.select().from(chantiers).where(eq(chantiers.entrepriseId, e)),
      tx.select().from(prestations).where(eq(prestations.entrepriseId, e)),
      tx.select().from(materiel).where(eq(materiel.entrepriseId, e)),
      tx.select().from(notesVocales).where(eq(notesVocales.entrepriseId, e)),
      tx.select().from(photos).where(eq(photos.entrepriseId, e)),
      // Les achats et leur TVA déductible. **Ils partent avec le reste** : le
      // patron a le droit d'emporter TOUTES ses données, et ses tickets sont
      // parmi les plus personnelles — ils disent où il fait le plein et quand
      // il travaille. Le contrôle d'exhaustivité les a réclamés avant qu'on y
      // pense (`test-export-entreprise.ts`).
      tx.select().from(achatsTva).where(eq(achatsTva.entrepriseId, e)),
      tx.select().from(tarifs).where(eq(tarifs.entrepriseId, e)),
      tx.select().from(lignesPrix).where(eq(lignesPrix.entrepriseId, e)),
      // **Quelles prestations chaque ligne de devis vend** (migration 0069).
      // Sans ce lien, une sauvegarde rendrait les lignes et les prestations
      // sans dire lesquelles vont ensemble : le devis se relirait, mais plus
      // rien ne saurait à quel travail appartient un montant — et c'est de
      // cette ignorance-là qu'est venue la case d'abattage fausse du 26 août.
      // Le contrôle d'exhaustivité l'a réclamé avant qu'on y pense.
      tx.select().from(lignesPrixPrestations).where(eq(lignesPrixPrestations.entrepriseId, e)),
      tx.select().from(devis).where(eq(devis.entrepriseId, e)),
      tx.select().from(lignesDevis).where(eq(lignesDevis.entrepriseId, e)),
      // L'échéancier d'acomptes de chaque devis (migration 0088) : sans lui, un
      // devis sauvegardé perdrait ce qui a été convenu sur le règlement.
      tx.select().from(acomptesDevis).where(eq(acomptesDevis.entrepriseId, e)),
      tx.select().from(historiquePrix).where(eq(historiquePrix.entrepriseId, e)),
      tx.select().from(leconsPrix).where(eq(leconsPrix.entrepriseId, e)),
      tx.select().from(parametresChiffrage).where(eq(parametresChiffrage.entrepriseId, e)),
      tx.select().from(documents).where(eq(documents.entrepriseId, e)),
      tx.select().from(fragmentsDocuments).where(eq(fragmentsDocuments.entrepriseId, e)),
      tx.select().from(brouillonsInformations).where(eq(brouillonsInformations.entrepriseId, e)),
      tx.select().from(propositionsIa).where(eq(propositionsIa.entrepriseId, e)),
      tx.select().from(precisionsChantier).where(eq(precisionsChantier.entrepriseId, e)),
      tx.select().from(envoisDevis).where(eq(envoisDevis.entrepriseId, e)),
      tx.select().from(acceptationsDefaites).where(eq(acceptationsDefaites.entrepriseId, e)),
      tx.select().from(audiosAPurger).where(eq(audiosAPurger.entrepriseId, e)),
      tx.select().from(factures).where(eq(factures.entrepriseId, e)),
      tx.select().from(lignesFacture).where(eq(lignesFacture.entrepriseId, e)),
      tx.select().from(envoisFactures).where(eq(envoisFactures.entrepriseId, e)),
      tx.select().from(correctionsDictee).where(eq(correctionsDictee.entrepriseId, e)),
      tx.select().from(grillePrix).where(eq(grillePrix.entrepriseId, e)),
      // **Les jetons sont exclus de la requête, pas filtrés après coup.**
      //
      // Ce fichier se télécharge et s'envoie par courriel. Y joindre les jetons
      // d'un compte Google — même chiffrés, la clé se dérivant d'une
      // configuration serveur — reviendrait à faire circuler l'accès à l'agenda
      // de l'artisan dans une pièce jointe. Ce qui n'est pas sélectionné ne peut
      // pas fuir par une distraction plus tard.
      //
      // Ce qui reste est bien SA donnée, et lui appartient : quel compte est
      // relié, depuis quand, et si la lecture fonctionne encore.
      tx
        .select({
          id: agendasExternes.id,
          entrepriseId: agendasExternes.entrepriseId,
          fournisseur: agendasExternes.fournisseur,
          compte: agendasExternes.compte,
          actif: agendasExternes.actif,
          derniereLectureAt: agendasExternes.derniereLectureAt,
          derniereErreur: agendasExternes.derniereErreur,
          createdAt: agendasExternes.createdAt,
          updatedAt: agendasExternes.updatedAt,
        })
        .from(agendasExternes)
        .where(eq(agendasExternes.entrepriseId, e)),
      // Les noms que le patron a donnés à ses équipes. C'est SA saisie, et rien
      // ne la reconstitue : elle part avec le reste de ses données.
      tx.select().from(equipes).where(eq(equipes.entrepriseId, e)),
      // **Qui va sur quel chantier, demi-journée par demi-journée** (migration
      // 0058). C'est sa saisie, et elle ne se reconstitue pas : rien, dans le
      // chantier, ne dit après coup qui l'a fait. Une sauvegarde qui l'oublierait
      // rendrait un planning dont toutes les pastilles seraient vides.
      tx
        .select()
        .from(equipesDuChantier)
        .where(eq(equipesDuChantier.entrepriseId, e)),
      // Les jours où une équipe n'est pas là (14 août 2026, `ARCHITECTURE.md`
      // §109). C'est sa saisie, et elle commande les dates qu'Atlas propose à
      // ses clients : une sauvegarde qui l'oublierait rendrait un planning qui
      // ne se comporte plus comme le sien.
      tx.select().from(absencesEquipe).where(eq(absencesEquipe.entrepriseId, e)),
      // Les jours travaillés qu'il a corrigés à la main (migration 0166) : une
      // sauvegarde qui les perdrait rendrait des mois que le comptable a reçus
      // autrement.
      tx.select().from(joursTravaillesCorriges).where(eq(joursTravaillesCorriges.entrepriseId, e)),
      // Les tranches et les travaux qu'il a réglés lui-même (14 août 2026,
      // `ARCHITECTURE.md` §102). Sans eux, une sauvegarde rendrait ses prix
      // sans rendre les cases qui leur donnent un sens : « 1 400 € » pour
      // « d90_2 » ne veut rien dire une fois la tranche perdue.
      tx.select().from(tranchesGrille).where(eq(tranchesGrille.entrepriseId, e)),
      tx.select().from(naturesGrille).where(eq(naturesGrille.entrepriseId, e)),
      // Les règlements reçus (migration 0045). Sans eux, une sauvegarde rendrait
      // les factures sans dire lesquelles ont été payées — donc sans permettre
      // de reconstituer un seul relevé de TVA.
      tx.select().from(paiementsFacture).where(eq(paiementsFacture.entrepriseId, e)),
      // Les avoirs (migration 0101) : sans eux, une sauvegarde rendrait des
      // factures qui réclament des sommes déjà annulées, et un relevé de TVA
      // faux de leur montant.
      tx.select().from(avoirs).where(eq(avoirs.entrepriseId, e)),
      // Ce qu'il a déclaré « Il ne me paiera pas » : sans cela, les rappels
      // qu'il a fait taire reviendraient à la restauration.
      tx.select().from(facturesNonPayees).where(eq(facturesNonPayees.entrepriseId, e)),
      // Les règlements retirés (migration 0103) : sans eux, un mois déjà
      // déclaré qui a baissé ne dirait plus pourquoi une fois restauré.
      tx.select().from(reglementsRetires).where(eq(reglementsRetires.entrepriseId, e)),
      // Le journal des paiements (migration 0202), dans l'ordre de sa chaîne :
      // c'est la trace que le contrôleur des impôts demande au logiciel de
      // caisse, et la seule copie qui reste à l'artisan si son compte ferme.
      // L'heure s'y donne aussi telle que l'empreinte la lit, à la
      // microseconde (`ecritLeExact`) : la date en JSON s'arrête à la
      // milliseconde, et un contrôleur ne pourrait pas recalculer la chaîne.
      tx
        .select({ ...getTableColumns(journalDesPaiements), ecritLeExact: sql<string>`to_char(${journalDesPaiements.ecritLe} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')` })
        .from(journalDesPaiements)
        .where(eq(journalDesPaiements.entrepriseId, e))
        .orderBy(journalDesPaiements.rang),
      // La clôture de chaque année (0204), et ce que dit la relecture de la
      // chaîne, faite par la base elle-même au moment de l'export.
      tx.select().from(cloturesDuJournal).where(eq(cloturesDuJournal.entrepriseId, e)).orderBy(cloturesDuJournal.annee),
      tx.execute(sql`SELECT lignes::int AS lignes, rompu_au::int AS "rompuAu", raison, total_du_journal()::text AS "totalEncaisse" FROM controler_journal_des_paiements()`).then((x) => x.rows),
      // L'attestation de caisse qu'il a signée (0205) : c'est elle qu'il montre au contrôleur.
      tx.select().from(attestationsCaisse).where(eq(attestationsCaisse.entrepriseId, e)),
      // Ses contrats d'entretien (0107) et les envois de leurs dates (0108) :
      // un contrat accepté porte la preuve de l'accord (empreinte, heure,
      // adresse) et les prix que ses passages factureront. Rien ne le refait.
      tx.select().from(contratsEntretien).where(eq(contratsEntretien.entrepriseId, e)),
      tx.select().from(envoisDatesContrat).where(eq(envoisDatesContrat.entrepriseId, e)),
      // Le modèle de fiche d'entretien (migration 0051). C'est SA saisie —
      // les prestations, leurs familles, leur ordre —, et rien ne la
      // reconstitue : le modèle fourni au départ n'est qu'un point de départ,
      // que dix retraits et cinq ajouts ont pu éloigner de tout ce qu'Atlas
      // sait engendrer. Une sauvegarde qui l'oublierait rendrait des rapports
      // d'entretien dont plus personne ne saurait de quelle fiche ils viennent.
      tx
        .select()
        .from(prestationsEntretien)
        .where(eq(prestationsEntretien.entrepriseId, e)),
      // Les passages d'entretien et leurs lignes (migration 0055). Ce sont les
      // rapports partis chez ses clients — avec leur horodatage et leur
      // empreinte, qui font la preuve du passage depuis qu'il a écarté les
      // signatures (16 août 2026). Rien ne les reconstitue : les lignes sont
      // une COPIE du modèle au jour dit, et le modèle a bougé depuis. Une
      // sauvegarde qui les oublierait perdrait exactement ce dont il aurait
      // besoin le jour où un client conteste.
      tx.select().from(passagesEntretien).where(eq(passagesEntretien.entrepriseId, e)),
      tx.select().from(lignesPassage).where(eq(lignesPassage.entrepriseId, e)),
      // Les mots qu'il a ajoutés au catalogue (migration 0052). C'est SA
      // saisie, et rien ne la reconstitue : le vocabulaire d'Atlas, lui, se
      // retrouve tout seul — ses mots à lui, non. Une sauvegarde qui les
      // oublierait rendrait une dictée qui ne comprend plus ce qu'elle
      // comprenait la veille, sans que rien ne dise pourquoi.
      tx.select().from(motsCatalogue).where(eq(motsCatalogue.entrepriseId, e)),
      // Les diagnostics végétaux et leurs photos. **Ils partent avec le reste**,
      // et le contrôle d'exhaustivité les a réclamés le jour même où les tables
      // sont nées — avant qu'on y pense. Ce sont des données personnelles à part
      // entière : une photo de diagnostic est prise chez quelqu'un, et le
      // diagnostic dit ce qu'on a trouvé dans son jardin.
      tx.select().from(diagnostics).where(eq(diagnostics.entrepriseId, e)),
      tx.select().from(photosDiagnostic).where(eq(photosDiagnostic.entrepriseId, e)),
      tx.select().from(hypothesesDiagnostic).where(eq(hypothesesDiagnostic.entrepriseId, e)),
      // La file de purge part aussi, comme `audios_a_purger` : elle dit à
      // quelle date chaque photo doit disparaître, ce qui est une information
      // sur SES données. Exporter l'une sans l'autre aurait été une divergence
      // sans raison.
      tx.select().from(photosDiagnosticAPurger).where(eq(photosDiagnosticAPurger.entrepriseId, e)),
      // **Le fil de l'assistant part avec le reste (migration 0069).** Ce sont
      // ses questions et ce qu'Atlas lui a répondu : de la donnée personnelle,
      // et de la plus parlante. Une « sauvegarde complète » qui tairait ce qu'il
      // a demandé n'en serait pas une — et c'est le contrôle d'exhaustivité qui
      // l'a réclamée, le jour même où la table est née.
      tx.select().from(messagesAssistant).where(eq(messagesAssistant.entrepriseId, e)),
      // **Les rappels qu'il a rangés d'un « J'ai vu » (migration 0071).** Ce
      // sont ses gestes, et ils disent quand il a vu quoi : les taire ferait
      // revenir, sur une base restaurée, des rappels qu'il avait acquittés.
      tx.select().from(rappelsVus).where(eq(rappelsVus.entrepriseId, e)),
      // **Les retours d'intervention, leurs tâches et leurs photos
      // (migration 0080).** C'est ce que le salarié a constaté sur place : ce
      // qui a été fait, ce qui ne l'a pas été, et ce qu'il a signalé. Rien ne
      // les reconstitue — le devis dit ce qui était PRÉVU, jamais ce qui a eu
      // lieu. Et c'est exactement la pièce qu'on relit le jour où un client
      // conteste, comme les passages d'entretien plus haut.
      //
      // Les photos, elles, sont déjà dans `photos` : cette table ne porte que
      // le lien. L'exporter quand même est ce qui permet de savoir LESQUELLES
      // faisaient la preuve — sans elle, une reprise rendrait un retour muet
      // au milieu des photos du chantier.
      tx.select().from(retoursIntervention).where(eq(retoursIntervention.entrepriseId, e)),
      tx.select().from(retoursInterventionTaches).where(eq(retoursInterventionTaches.entrepriseId, e)),
      tx.select().from(retoursInterventionPhotos).where(eq(retoursInterventionPhotos.entrepriseId, e)),
      // **Qui a déjà ouvert quel retour (migration 0083).** Ce sont ses
      // lectures : sans elles, une base restaurée rallumerait la pastille sur
      // tout ce qu'il avait déjà lu, et il relirait la soirée entière.
      tx.select().from(retoursInterventionVus).where(eq(retoursInterventionVus.entrepriseId, e)),
      // **SON ABONNEMENT, ET CE QUE LE PRESTATAIRE EN A DIT (migration 0084).**
      //
      // Sans lui, une base restaurée dirait « Aucun abonnement » à quelqu'un
      // qui paie — et l'écran lui proposerait de s'abonner une seconde fois.
      //
      // **Les identifiants du prestataire partent AUSSI**, et c'est voulu : ce
      // sont eux qui rattachent la ligne à ce qui est réellement prélevé sur
      // son compte. Les taire rendrait l'export joli et inutile le jour où il
      // sert. Ils n'ouvrent rien par eux-mêmes — sans la clé secrète, un
      // identifiant d'abonnement ne permet aucun appel.
      tx.select().from(abonnements).where(eq(abonnements.entrepriseId, e)),
      // Le journal des événements de paiement : ce qui est arrivé, et quand.
      // C'est la trace qu'on relit le jour où un prélèvement est contesté.
      tx.select().from(evenementsPaiement).where(eq(evenementsPaiement.entrepriseId, e)),
      // **OÙ chaque chantier est posé, demi-journée par demi-journée**
      // (migration 0085). Sans elles, une reprise rendrait les chantiers et
      // leur durée demandée, mais plus rien ne dirait QUAND ils tiennent : le
      // planning d'une saison entière serait à refaire à la main. Le contrôle
      // d'exhaustivité les a réclamées le soir même de leur arrivée.
      tx.select().from(creneauxChantier).where(eq(creneauxChantier.entrepriseId, e)),
      // Les fiches de sécurité (migration 0099) : gardées deux ans par la loi,
      // donc à reprendre avec tout le reste — la signature dessinée comprise.
      tx.select().from(fichesSecurite).where(eq(fichesSecurite.entrepriseId, e)),
      tx.select().from(fichesSecuritePhotos).where(eq(fichesSecuritePhotos.entrepriseId, e)),
      tx.select().from(fichesSecuriteMemoire).where(eq(fichesSecuriteMemoire.entrepriseId, e)),
      // Les véhicules (migration 0131) : leurs papiers et les dates de leurs
      // contrôles. Un véhicule retiré part aussi : la ligne garde ses papiers.
      tx.select().from(vehicules).where(eq(vehicules.entrepriseId, e)),
      // Ses fournisseurs et ses partenaires (migration 0132) : ce qu'il paie,
      // les devis reçus et leur fichier, les listes envoyées, ses deux marges.
      tx.select().from(societesAchat).where(eq(societesAchat.entrepriseId, e)),
      tx.select().from(devisRecus).where(eq(devisRecus.entrepriseId, e)),
      tx.select().from(prixAchat).where(eq(prixAchat.entrepriseId, e)),
      tx.select().from(demandesEnvoyees).where(eq(demandesEnvoyees.entrepriseId, e)),
      tx.select().from(margesAchat).where(eq(margesAchat.entrepriseId, e)),
      // Les devis et factures importés (migration 0136), et leurs envois.
      tx.select().from(envoisPieces).where(eq(envoisPieces.entrepriseId, e)),
      tx.select().from(piecesImportees).where(eq(piecesImportees.entrepriseId, e)),
      // Sa banque reliée et les virements qu'Atlas y a lus (migration 0140).
      // **Sans la session du prestataire** : elle ouvre la lecture de son
      // compte, et une archive téléchargée voyage ; la sauvegarde dit quelle
      // banque est reliée et jusqu'à quand, jamais de quoi la relire.
      tx.select(liaisonSansSession).from(liaisonsBancaires).where(eq(liaisonsBancaires.entrepriseId, e)),
      tx.select().from(virementsRecus).where(eq(virementsRecus.entrepriseId, e)),
      // Chaque ligne du relevé, entrées et sorties (migration 0142) : c'est le
      // fond du dossier du comptable, et la banque ne les rend plus après
      // quatre-vingt-dix jours.
      tx.select().from(mouvementsBancaires).where(eq(mouvementsBancaires.entrepriseId, e)),
      // Sa plateforme de facture électronique et ce qu'elle a dit de chaque
      // facture déposée (migration 0169). **Sans le secret** : chiffré ou
      // non, il ouvre son compte chez la plateforme, et une archive voyage.
      tx.select(plateformeSansSecret).from(liaisonsPlateformes).where(eq(liaisonsPlateformes.entrepriseId, e)),
      tx.select().from(transmissionsFactures).where(eq(transmissionsFactures.entrepriseId, e)),
      // Les dossiers rangés pour le comptable et leurs bilans (migration
      // 0144) : gardés dix ans par Atlas, et c'est la sauvegarde qui permet de
      // les garder plus longtemps.
      tx.select().from(dossiersComptables).where(eq(dossiersComptables.entrepriseId, e)),
      // Ceux refaits avec leurs corrections, et ce que Cause retient pour un
      // fournisseur (migration 0259).
      tx.select().from(dossiersRefaits).where(eq(dossiersRefaits.entrepriseId, e)),
      tx.select().from(categoriesRetenues).where(eq(categoriesRetenues.entrepriseId, e)),
      tx.select().from(bilansComptables).where(eq(bilansComptables.entrepriseId, e)),
      // Les liens donnés au comptable et ses verdicts (migration 0145). Le
      // lien part par son empreinte seule : elle ne rouvre rien.
      tx.select().from(envoisComptable).where(eq(envoisComptable.entrepriseId, e)),
      tx.select().from(verdictsComptable).where(eq(verdictsComptable.entrepriseId, e)),
      // L'attestation que le comptable signe (migration 0151) : sa conclusion,
      // qui il est, et le PDF signé, rangé avec les fichiers.
      tx.select().from(attestationsComptable).where(eq(attestationsComptable.entrepriseId, e)),
      // Les corrections que le comptable a demandées (migration 0152), avec son mot.
      tx.select().from(retoursComptable).where(eq(retoursComptable.entrepriseId, e)),
      // Ses crédits IA, mois par mois (migration 0148) : une estimation, pas une facture.
      tx.select().from(consommationIa).where(eq(consommationIa.entrepriseId, e)),
      // Les factures d'abonnement qu'Atlas lui a émises (migration 0175) : ses
      // factures d'achat, que son comptable lui réclamera. Leur PDF part avec.
      tx.select().from(facturesAtlas).where(eq(facturesAtlas.entrepriseId, e)),
      // Ses objectifs de l'année (migration 0181) : SA saisie, que rien ne
      // reconstitue.
      tx.select().from(objectifsAnnee).where(eq(objectifsAnnee.entrepriseId, e)),
      // Les heures du retour du jour (migration 0179) : la seule trace des
      // durées que l'attestation fiscale de ses clients exige. Une reprise qui
      // les perdrait ne saurait plus en faire aucune.
      tx.select().from(heuresDIntervention).where(eq(heuresDIntervention.entrepriseId, e)),
      // Les attestations parties, une ligne par envoi, avec leur empreinte.
      tx.select().from(attestationsFiscalesEnvoyees).where(eq(attestationsFiscalesEnvoyees.entrepriseId, e)),
      // L'avance immédiate (migration 0180) : sa liaison **sans les deux codes**
      // (chiffrés ou non, ils font verser l'Urssaf sur son compte, et une
      // archive voyage), ses clients inscrits et ses demandes de paiement.
      tx.select(urssafSansCodes).from(liaisonsUrssaf).where(eq(liaisonsUrssaf.entrepriseId, e)),
      tx.select().from(inscriptionsUrssaf).where(eq(inscriptionsUrssaf.entrepriseId, e)),
      tx.select().from(demandesUrssaf).where(eq(demandesUrssaf.entrepriseId, e)),
      // Ses dossiers d'arrosage et leurs plans enregistrés (migration 0193) :
      // ce que Cause lui a rendu, figé. Un oublié n'a plus ni nom ni fichier.
      tx.select().from(dossiersArrosage).where(eq(dossiersArrosage.entrepriseId, e)),
      tx.select().from(plansArrosage).where(eq(plansArrosage.entrepriseId, e)),
      // Comme `photos_diagnostic_a_purger` : la file dit quand un dossier
      // oublié s'effacera.
      tx.select().from(dossiersArrosageAPurger).where(eq(dossiersArrosageAPurger.entrepriseId, e)),
      // Le plan d'arrosage et le diagnostic offerts qu'il a déjà pris (0198) :
      // une reprise qui les perdrait les lui offrirait une seconde fois.
      tx.select().from(offresPrises).where(eq(offresPrises.entrepriseId, e)),
      // Les logos qu'il a ajoutés à côté du sien (0222) : les lignes, et leurs
      // images plus bas, rangées avec le sien.
      tx.select().from(logosDocuments).where(eq(logosDocuments.entrepriseId, e)),
      // L'allure de sa facture, et ce qui attend « Valider » (0253), images comprises.
      tx.select().from(alluresDocuments).where(eq(alluresDocuments.entrepriseId, e)),
      imagesDesAllures(tx, e),
      // Qui il a invité à lire ses dossiers, retiré ou non (0231), et ce que
      // ces personnes ont ouvert : ses dossiers sont partis chez elles, la
      // trace aussi lui appartient.
      tx.select().from(accesComptables).where(eq(accesComptables.entrepriseId, e)),
      tx.select().from(journalComptable).where(eq(journalComptable.entrepriseId, e)),
      // Les règlements retirés après l'arrêt de leur dossier (0252) : sans
      // elles, le dossier suivant restauré ne dirait plus pourquoi il annule.
      tx.select().from(ecrituresCorrectives).where(eq(ecrituresCorrectives.entrepriseId, e)),
      tx.select().from(rectifications).where(eq(rectifications.entrepriseId, e)),
      // Ses factures d'acompte (0256) et leurs liens : des factures, numérotées
      // dans la suite des siennes ; sans elles, une restauration trouerait la
      // suite des numéros.
      tx.select().from(facturesDAcompte).where(eq(facturesDAcompte.entrepriseId, e)),
      tx.select().from(envoisFacturesDAcompte).where(eq(envoisFacturesDAcompte.entrepriseId, e)),
      // Les achats qu'il a dits distincts sous « En double ? » (0254) : sans
      // elles, Ma TVA restaurée lui reposerait la question.
      tx.select().from(achatsDistincts).where(eq(achatsDistincts.entrepriseId, e)),
    ]);

    // Ordre volontaire : parents avant enfants. Une reprise qui rejouerait ce
    // fichier ligne à ligne n'aurait alors aucune contrainte à désactiver.
    const tables: Record<string, Record<string, unknown>[]> = {
      entreprises: entreprise,
      entreprise_compteurs: compteurs,
      membres_entreprise: membres,
      clients: lesClients,
      chantiers: lesChantiers,
      prestations: lesPrestations,
      materiel: leMateriel,
      notes_vocales: lesNotes,
      photos: lesPhotos,
      achats_tva: lesAchatsTva,
      tarifs: lesTarifs,
      lignes_prix: lesLignesPrix,
      lignes_prix_prestations: lesLiaisonsPrestations,
      devis: lesDevis,
      lignes_devis: lesLignesDevis,
      acomptes_devis: lesAcomptesDevis,
      historique_prix: lHistorique,
      // La mémoire des corrections du patron. C'est ce qu'Atlas a appris de lui
      // — la perdre lui ferait recommencer son apprentissage à zéro.
      lecons_prix: lesLecons,
      parametres_chiffrage: lesParametres,
      documents: lesDocuments,
      fragments_documents: lesFragments,
      brouillons_informations: lesBrouillons,
      propositions_ia: lesPropositions,
      // Ce qu'il a répondu quand l'agent l'a arrêté avant de chiffrer. Sans
      // elles, une sauvegarde restituerait des devis dont on ne saurait plus
      // sur quelle technique ni quel diamètre ils ont été établis.
      precisions_chantier: lesPrecisions,
      envois_devis: lesEnvois,
      // Une acceptation défaite (migration 0123) : la seule trace qu'un client
      // avait accepté. Une sauvegarde qui l'oublierait effacerait la preuve.
      acceptations_defaites: lesAcceptationsDefaites,
      audios_a_purger: lesAudiosAPurger,
      factures: lesFactures,
      lignes_facture: lesLignesFacture,
      // Les liens de facture remis aux clients : sans eux, une sauvegarde ne
      // dirait plus quelle facture est réellement partie, ni quand.
      envois_factures: lesEnvoisFactures,
      // Ce que l'artisan a corrigé après une dictée : c'est SA mémoire, faite de
      // ses libellés et de ses prix. Elle part avec ses données, comme le reste.
      corrections_dictee: lesCorrections,
      // Sa grille de prix pour fendre le bois. Chaque case est une décision
      // qu'il a prise, ou un prix qu'il a réellement pratiqué : la perdre lui
      // ferait rechiffrer à l'aveugle des chantiers déjà arbitrés.
      grille_prix: laGrillePrix,
      // Les tranches et les travaux qui donnent leur sens aux cases ci-dessus.
      tranches_grille: sesTranches,
      natures_grille: sesNatures,
      // Ce qui a été encaissé, et quand : c'est ce qui date sa TVA.
      paiements_facture: lesReglements,
      avoirs: lesAvoirs,
      factures_non_payees: lesNonPayees,
      reglements_retires: lesRetires,
      journal_des_paiements: leJournal,
      clotures_du_journal: sesClotures,
      controle_du_journal: leControle,
      attestations_caisse: sesAttestations,
      contrats_entretien: sesContrats,
      envois_dates_contrat: sesEnvoisDeDates,
      // Sans les jetons — voir la requête ci-dessus.
      agendas_externes: lesAgendas,
      equipes: lesEquipes,
      equipes_du_chantier: sesEquipesDeChantier,
      absences_equipe: sesAbsences,
      jours_travailles_corriges: sesJoursCorriges,
      // Le modèle de fiche d'entretien : ses prestations, ses familles, son ordre.
      prestations_entretien: sonModeleEntretien,
      passages_entretien: sesPassages,
      lignes_passage: sesLignesPassage,
      mots_catalogue: sesMotsCatalogue,
      diagnostics: sesDiagnostics,
      photos_diagnostic: sesPhotosDiagnostic,
      // Les hypothèses internes du moteur. Jamais affichées, mais elles sont à
      // lui : elles disent POURQUOI un diagnostic a conclu ce qu'il a conclu,
      // et c'est exactement ce qu'on veut relire le jour où il est contesté.
      hypotheses_diagnostic: sesHypotheses,
      photos_diagnostic_a_purger: sesPhotosAPurger,
      // Ses échanges avec l'assistant : ce qu'il a demandé, et ce qu'on lui a
      // répondu.
      messages_assistant: sesEchangesAssistant,
      rappels_vus: sesRappelsRanges,
      // Ce que le salarié a constaté en fin de chantier. Parent avant enfants,
      // comme partout ici : rejoué ligne à ligne, rien n'a de contrainte à
      // désactiver.
      retours_intervention: sesRetours,
      retours_intervention_taches: sesTachesDeRetour,
      retours_intervention_photos: sesPhotosDeRetour,
      retours_intervention_vus: sesRetoursLus,
      // Son abonnement, et le journal de ce que le prestataire en a dit.
      abonnements: sonAbonnement,
      evenements_paiement: sesEvenementsDePaiement,
      creneaux_chantier: sesCreneauxPoses,
      // La fiche de sécurité de chaque chantier, ses photos, et ce qui est
      // gardé d'une fiche à l'autre. Parent avant enfants.
      fiches_securite: sesFichesDeSecurite,
      fiches_securite_photos: sesPhotosDeFiche,
      fiches_securite_memoire: saMemoireDesFiches,
      vehicules: sesVehicules,
      // Parent avant enfants : la société, ses devis, puis les prix qui en sont lus.
      societes_achat: sesSocietesAchat,
      devis_recus: sesDevisRecus,
      prix_achat: sesPrixAchat,
      demandes_envoyees: sesDemandes,
      marges_achat: sesMarges,
      // Parent avant enfants : l'envoi, puis ses pièces.
      envois_pieces: sesEnvoisDePieces,
      pieces_importees: sesPiecesImportees,
      liaisons_bancaires: saBanqueReliee,
      virements_recus: sesVirementsRecus,
      mouvements_bancaires: sesMouvementsBancaires,
      liaisons_plateformes: saPlateformeReliee,
      transmissions_factures: sesTransmissions,
      dossiers_comptables: sesDossiersComptables,
      dossiers_refaits: sesDossiersRefaits,
      categories_retenues: sesCategoriesRetenues,
      bilans_comptables: sesBilansComptables,
      envois_comptable: sesEnvoisAuComptable,
      verdicts_comptable: sesVerdictsDuComptable,
      attestations_comptable: sesAttestationsDuComptable,
      retours_comptable: sesRetoursDuComptable,
      consommation_ia: saConsommationIA,
      factures_atlas: sesFacturesAtlas,
      objectifs_annee: sesObjectifs,
      // Après les chantiers et les clients, qu'elles désignent.
      heures_d_intervention: sesHeures,
      attestations_fiscales_envoyees: sesAttestationsFiscales,
      // Après les clients et les factures, qu'elles désignent.
      liaisons_urssaf: saLiaisonUrssaf,
      inscriptions_urssaf: sesInscriptionsUrssaf,
      demandes_urssaf: sesDemandesUrssaf,
      dossiers_arrosage: sesDossiersArrosage,
      plans_arrosage: sesPlansArrosage,
      dossiers_arrosage_a_purger: sesDossiersAPurger,
      offres_prises: sesOffresPrises,
      logos_documents: sesLogos,
      allures_documents: sesAllures,
      // Parent avant enfants : l'accès, puis ce qu'il a ouvert.
      acces_comptables: sesAccesComptables,
      journal_comptable: sonJournalComptable,
      // Après les factures, qu'elles désignent.
      ecritures_correctives: sesAnnulations,
      rectifications: sesRectifications,
      factures_d_acompte: sesFacturesDAcompte,
      envois_factures_d_acompte: sesEnvoisDeFacturesDAcompte,
      // Après les achats, qu'elles désignent.
      achats_distincts: sesAchatsDistincts,
    };

    const compte: Record<string, number> = {};
    for (const [nom, lignes] of Object.entries(tables)) compte[nom] = lignes.length;

    // Les fichiers, dédoublonnés : un même PDF peut être référencé deux fois,
    // et l'écrire deux fois dans l'archive produirait un doublon que certains
    // décompresseurs refusent d'extraire.
    const vus = new Set<string>();
    const aRanger: FichierARanger[] = [];
    const ajouter = (
      cle: string | null,
      origine: FichierARanger["origine"],
      chantierId: string | null = null,
      libelle: string | null = null,
      jour: string | null = null
    ) => {
      if (!cle || vus.has(cle)) return;
      vus.add(cle);
      aRanger.push({ storageKey: cle, origine, chantierId, libelle, jour });
    };
    const jourDe = (d: Date | string | null | undefined) =>
      d ? (typeof d === "string" ? d.slice(0, 10) : jourIso(d)) : null;

    for (const p of lesPhotos) ajouter(p.storageKey, "photo", p.chantierId, null, jourDe(p.createdAt));
    // Sa demande du 26 décembre 2026 : l'audio d'une dictée transcrite ne sert
    // à rien dans l'archive, ses mots partent dans `notes_vocales`. Seul
    // l'audio d'une dictée sans mots part : il n'en reste pas d'autre trace.
    for (const n of lesNotes) {
      if (transcriptionDisponible(etatTranscription(n, estTranscriptionSimulee(n.transcription)))) continue;
      ajouter(n.storageKey, "note-vocale", n.chantierId, null, jourDe(n.createdAt));
    }
    for (const d of lesDevis)
      ajouter(
        d.pdfStorageKey,
        "devis-pdf",
        d.chantierId,
        d.numeroVersion > 1 ? `${d.numeroCommercial} version ${d.numeroVersion}` : d.numeroCommercial,
        null
      );
    for (const f of lesFactures) ajouter(f.pdfStorageKey, "facture-pdf", f.chantierId, f.numeroCommercial, null);
    const chantierDeLaFacture = new Map(lesFactures.map((f) => [f.id, f.chantierId]));
    for (const a of lesAvoirs)
      ajouter(a.pdfStorageKey, "avoir-pdf", chantierDeLaFacture.get(a.factureId) ?? null, a.numero, null);
    // La facture d'acompte se range avec les factures, au chantier de son acompte.
    const chantierDuReglement = new Map(
      lesReglements.map((r) => [r.id, r.chantierId ?? (r.factureId ? (chantierDeLaFacture.get(r.factureId) ?? null) : null)])
    );
    for (const f of sesFacturesDAcompte)
      ajouter(f.pdfStorageKey, "facture-pdf", chantierDuReglement.get(f.paiementId) ?? null, f.numero, f.dateEmission);
    // Les photos de diagnostic partent avec le reste. Celles déjà purgées ont
    // une clé nulle : `ajouter` les ignore, plutôt que de faire échouer
    // l'archive sur un objet qui n'existe plus (c'est le cas normal après
    // 90 jours, pas une anomalie).
    const chantierDuDiagnostic = new Map(sesDiagnostics.map((d) => [d.id, d.chantierId]));
    for (const p of sesPhotosDiagnostic)
      ajouter(p.storageKey, "photo", chantierDuDiagnostic.get(p.diagnosticId) ?? null, "diagnostic", jourDe(p.createdAt));

    /**
     * **LE LOGO ET LES TICKETS DE CAISSE PARTENT AUSSI** — lot de clôture,
     * 29 août 2026.
     *
     * Ils manquaient, et c'était connu depuis le lot Sauvegarde : les LIGNES
     * `achats_tva` partaient bien, mais **pas la photo du ticket qu'elles
     * nomment**. Une archive « toutes mes données » qui rend la ligne « Total
     * Access, 62,40 € » sans le justificatif est incomplète au sens qui compte
     * — c'est le papier qui vaut preuve devant l'administration.
     *
     * Idem pour le logo : il appartient à l'entreprise, il a été téléversé par
     * elle, et rien ne justifiait qu'il reste derrière.
     *
     * **La correction est de deux lignes parce que les données étaient déjà
     * lues** : `lesAchatsTva` et `entreprise` sont chargés plus haut pour les
     * tables. Il ne manquait que de les parcourir. C'est ce qui a fait juger la
     * correction sûre plutôt que disproportionnée.
     */
    // La facture d'un fournisseur entrée aux achats (migration 0248) se range
    // parmi les factures reçues : ce qu'il ouvre s'appelle comme Ma TVA le dit
    // (`motDuTicket`), jamais « Ticket ».
    for (const a of lesAchatsTva) ajouter(a.photoCle, a.factureRecueId ? "facture-recue" : "ticket-tva", null, a.fournisseur, jourDe(a.dateAchat));
    for (const ent of entreprise) ajouter(ent.logoStorageKey, "logo");
    // L'image propre du fond de page, rangée avec ses logos : c'est sa sœur.
    for (const ent of entreprise) ajouter(ent.fondStorageKey, "logo");
    for (const l of sesLogos) ajouter(l.storageKey, "logo");
    // Le devis et la facture partagent leurs images : chacune part une fois.
    const dejaParties = new Set([...entreprise.flatMap((ent) => [ent.logoStorageKey, ent.fondStorageKey]), ...sesLogos.map((l) => l.storageKey)]);
    for (const cle of lesImagesDesAllures) if (!dejaParties.has(cle)) ajouter(cle, "logo");
    // Ses plans d'arrosage : le PDF archivé et la photo du croquis, au nom du dossier.
    const nomDuDossier = new Map(sesDossiersArrosage.map((d) => [d.id, d.nom ?? ""]));
    for (const p of sesPlansArrosage) {
      const nom = `${nomDuDossier.get(p.dossierId) ?? ""} version ${p.version}`;
      ajouter(p.pdfCle, "plan-arrosage", null, nom, jourDe(p.createdAt));
      ajouter(p.photoCle, "croquis-arrosage", null, nom, jourDe(p.createdAt));
    }
    // Les papiers des véhicules, rangés sous « Véhicules » au nom du camion.
    for (const v of sesVehicules) {
      ajouter(v.carteGriseCle, "vehicule", null, `${v.nom} carte grise`, jourDe(v.carteGriseLe));
      ajouter(v.assuranceCle, "vehicule", null, `${v.nom} assurance`, jourDe(v.assuranceLe));
      ajouter(v.controleCle, "vehicule", null, `${v.nom} contrôle technique`, jourDe(v.controleLe));
    }
    // Les devis et les factures reçus de ses fournisseurs, rangés au nom de la
    // société et du document, chacun dans son dossier.
    const nomDeLaSociete = new Map(sesSocietesAchat.map((x) => [x.id, x.nom]));
    for (const d of sesDevisRecus) {
      ajouter(d.fichierCle, d.genre === "facture" ? "facture-recue" : "devis-recu", null, `${nomDeLaSociete.get(d.societeId) ?? ""} ${d.nom}`, d.recuLe);
    }

    // Rangés sous le nom du client et du chantier, jamais sous leur
    // identifiant : c'est ce qu'il voit en ouvrant l'archive sur son téléphone.
    const nomDuClient = new Map(lesClients.map((c) => [c.id, c.nom]));
    // Les devis et factures importés : ils n'ont pas de chantier, ils portent
    // le nom de leur client et leur numéro.
    for (const p of sesPiecesImportees) {
      const client = p.clientId ? (nomDuClient.get(p.clientId) ?? p.nomLu) : p.nomLu;
      ajouter(p.fichierCle, p.genre === "facture" ? "facture-pdf" : "devis-pdf", null, [client, p.numero].filter(Boolean).join(" "), p.jour);
    }
    for (const d of await lireLesDossiersArretes(tx)) ajouter(d.fichierCle, "dossier-comptable", null, `du ${d.du} au ${d.au}`, null);
    const auDossier = new Map(sesDossiersComptables.map((d) => [d.id, `du ${d.du} au ${d.au}`]));
    for (const b of sesBilansComptables) ajouter(b.fichierCle, "bilan-comptable", null, auDossier.get(b.dossierId) ?? null, null);
    for (const a of sesAttestationsDuComptable) ajouter(a.fichierCle, "attestation-comptable", null, auDossier.get(a.dossierId) ?? null, jourIso(a.signeLe));
    for (const f of sesFacturesAtlas) ajouter(f.pdfStorageKey, "abonnement-atlas", null, f.numero, f.emiseLe);
    const chantiersDeRangement = new Map(
      lesChantiers.map((c) => [c.id, { nom: c.nom, client: c.clientId ? nomDuClient.get(c.clientId) ?? null : null }])
    );
    const chemins = rangerLesFichiers(aRanger, chantiersDeRangement);
    const fichiers: FichierAJoindre[] = aRanger.map((f, i) => ({
      storageKey: f.storageKey,
      origine: f.origine,
      chemin: chemins[i],
    }));

    return {
      versionFormat: VERSION_FORMAT_EXPORT,
      exporteLe: maintenant.toISOString(),
      entrepriseId: e,
      tables,
      compte,
      fichiers,
    };
  });
}

// Le jeton d'`envois_devis` est exporté, en connaissance de cause (et, pour la
// même raison, ceux des contrats d'entretien et de l'envoi de leurs dates). C'est une clé
// d'accès vivante à une page publique — mais l'écarter reviendrait à produire une
// sauvegarde d'où les envois ne pourraient pas être remis en place, pour protéger
// un secret qui expire de lui-même. Le mode d'emploi joint à l'archive le dit en
// toutes lettres, plutôt que de retirer la donnée en silence.
//
// Ce que l'export NE contient PAS, et pourquoi — écrit ici plutôt que dans un
// document, pour être relu par celui qui modifiera la liste ci-dessus :
//
// - `users`, `accounts`, `verification_tokens` : ce sont des identifiants de
//   connexion, pas des données d'entreprise. Les recopier dans un fichier
//   téléchargeable transformerait une sauvegarde en fuite de comptes.
// - `catalogue_prestations`, `catalogue_materiels`, `documents_legaux` : données
//   de référence, partagées par toutes les sociétés. Elles n'appartiennent pas
//   au patron et se retrouvent identiques sur n'importe quelle installation.
// - `acceptations_documents` : rattachée à l'utilisateur, pas à l'entreprise —
//   et sans valeur hors de l'installation qui l'a recueillie.
// - `fichiers_a_purger` : file de maintenance, sans donnée ni rattachement à
//   une entreprise.
