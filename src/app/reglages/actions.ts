"use server";

import { PERIODICITE_TVA_PAR_DEFAUT } from "@/server/periode-tva";
import { getCurrentCtx } from "@/server/session-ctx";
import { veilleurEnVie } from "@/server/etat-banc";
import { creerTarif, getTarif, listerTarifs, modifierTarif, PrixDeTarifRefuseError, supprimerTarif } from "@/server/repositories/tarifs";
import { lireFichierTarifs } from "@/server/import/lire-fichier-tarifs";
import { montantLu, rapprocher, type LigneImportee, type TarifExistant } from "@/lib/import-tarifs";
import { exigerProprietaire } from "@/server/autorisation";
import { exigerFonction } from "@/server/garde-action";
import { verifierLimite, LIMITES } from "@/server/rate-limit";
import { mettreAJourEntreprise, reglerCeQueVousFacturez } from "@/server/repositories/entreprises";
import { estCeQueLOnFacture } from "@/lib/cadre-de-facturation";
import { reglerExigibilite, reglerMethodeDesTaux } from "@/server/repositories/paiements-facture";
import type { Exigibilite } from "@/lib/exigibilite-tva";
import type { MethodeDesTaux } from "@/lib/methode-des-taux";
import {
  nommerEquipe,
  nommerLePatron,
  poserCouleurEcole,
  poserEnApprentissage,
  poserPatronSurLesChantiers,
  poserPhotoSalarie,
} from "@/server/repositories/equipes";
import { enregistrerObjet, supprimerObjet } from "@/server/storage";
import { preparerPhotoEntrante } from "@/server/photo-entrante";
import { logger } from "@/server/logger";
import {
  absenceDuJour,
  noterAbsenceEquipe,
  remplacerJoursDEcole,
  retirerAbsenceEquipe,
  type AbsenceEnregistree,
} from "@/server/repositories/absences-equipe";
import { phraseDuRefus, refusDeLAbsence, type MomentDuJour } from "@/lib/absences-equipe";
import { versionExecutee } from "@/server/version-executee";
import { issueApresMiseAJour, lireIssueMigrations } from "@/lib/issue-mise-a-jour";
import { estBancDEssai } from "@/profil-banc";
import { declarerLEcriture } from "@/server/declarer-l-ecriture";
import { relirePeriodesDEcole, type PeriodeDEcole, type PeriodeSaisie } from "@/lib/jours-d-ecole";
import { heureDite, jourIso } from "@/lib/jour";
import { refusDuPdfDepose } from "@/server/pdf/attestation-deposee";
import { ATTESTATION_MAX_PAGES } from "@/lib/attestation-decennale";
import { refusDuDocumentVehicule } from "@/lib/vehicules";
import { lireCalendrierEcole } from "@/server/ai/services/lire-calendrier-ecole";

/**
 * Écrire — ou effacer — le nom d'une équipe, par son RANG.
 *
 * **Vider le champ remet `null`, jamais une chaîne vide** : la base ne doit
 * porter qu'une seule façon de dire « pas de nom », sans quoi `libelleEquipe`
 * devrait connaître les deux. Effacer un nom, c'est revenir au repli
 * « Équipe B » — un état normal (`ARCHITECTURE.md` §51).
 */
export async function nommerEquipeAction(rang: number, nom: string) {
  const ctx = await getCurrentCtx();
  await exigerProprietaire(ctx, "nommer une équipe");
  const enregistree = await nommerEquipe(ctx, rang, nom);
  declarerLEcriture();
  return { rang: enregistree.rang, nom: enregistree.nom };
}

/**
 * Pose la tête d'un salarié : sa demande du 27 septembre 2026, planche
 * `appli/photo-des-salaries.html`, proposition B.
 *
 * **Le patron seul**, comme le nom : c'est lui qui tient la liste de ses gars.
 * **L'image passe par la porte commune** (`preparerPhotoEntrante`) : une photo
 * prise au téléphone porte l'endroit où elle a été prise, et un fichier qui
 * n'est pas une image est refusé là.
 *
 * Le refus se rend en valeur de retour : le message d'une exception levée ici
 * n'arriverait jamais jusqu'à lui (`AGENTS.md`).
 */
export async function poserPhotoSalarieAction(
  formData: FormData
): Promise<{ ok: true; photo: string } | { ok: false; raison: string }> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, "changer la photo d'un salarié");
    const rang = Number(formData.get("rang"));
    const fichier = formData.get("fichier");
    if (!Number.isInteger(rang) || rang < 1) return { ok: false, raison: "Ce salarié est introuvable." };
    if (!(fichier instanceof File)) return { ok: false, raison: "Aucune photo reçue." };

    const limite = await verifierLimite(`televersement:${ctx.entrepriseId}`, LIMITES.televersementFichier);
    if (!limite.autorise) return { ok: false, raison: limite.message };

    const prete = await preparerPhotoEntrante(fichier, "photo de salarié");
    if (!prete.ok) return { ok: false, raison: prete.raison };

    const objet = await enregistrerObjet(
      `entreprises/${ctx.entrepriseId}/salaries`,
      prete.photo.octets,
      prete.photo.extension,
      prete.photo.mimeType
    );
    const { avant } = await poserPhotoSalarie(ctx, rang, objet.storageKey);
    if (avant) await supprimerObjet(avant);
    declarerLEcriture();
    return { ok: true, photo: objet.storageKey };
  } catch (err) {
    logger.error("Enregistrement de la photo d'un salarié impossible", {
      erreur: err instanceof Error ? err.message : String(err),
    });
    return { ok: false, raison: "Cette photo n'a pas pu être enregistrée. Réessayez." };
  }
}

/**
 * Retire la tête d'un salarié. **Le fichier part avec** : une photo de
 * personne qu'on retire doit disparaître vraiment, pas seulement de l'écran.
 */
export async function retirerPhotoSalarieAction(
  rang: number
): Promise<{ ok: true } | { ok: false; raison: string }> {
  const ctx = await getCurrentCtx();
  try {
    await exigerProprietaire(ctx, "retirer la photo d'un salarié");
    const { avant } = await poserPhotoSalarie(ctx, rang, null);
    if (avant) await supprimerObjet(avant);
    declarerLEcriture();
    return { ok: true };
  } catch (err) {
    logger.error("Retrait de la photo d'un salarié impossible", {
      erreur: err instanceof Error ? err.message : String(err),
    });
    return { ok: false, raison: "Cette photo n'a pas pu être retirée. Réessayez." };
  }
}

export async function creerTarifAction(intitule: string, prix: string) {
  const ctx = await getCurrentCtx();
  await exigerProprietaire(ctx, "créer un tarif");
  const tarif = await creerTarif(ctx, { intitule, prix });
  declarerLEcriture();
  return tarif;
}

/**
 * **Un prix refusé se rend, avec celui que le tarif garde** (sa demande du
 * 17 décembre 2026) : la case s'y remet, et la phrase dit pourquoi. Levé, le
 * refus serait remplacé par un identifiant (`AGENTS.md`).
 */
export async function modifierTarifAction(
  id: string,
  data: { intitule?: string; prix?: string; unite?: string }
): Promise<{ ok: true; tarif: Awaited<ReturnType<typeof modifierTarif>> } | { ok: false; raison: string; prix: string | null }> {
  const ctx = await getCurrentCtx();
  await exigerProprietaire(ctx, "modifier un tarif");
  try {
    const tarif = await modifierTarif(ctx, id, data);
    declarerLEcriture();
    return { ok: true, tarif };
  } catch (err) {
    if (!(err instanceof PrixDeTarifRefuseError)) throw err;
    return { ok: false, raison: err.raison, prix: (await getTarif(ctx, id))?.prix ?? null };
  }
}

export async function supprimerTarifAction(id: string) {
  const ctx = await getCurrentCtx();
  await exigerProprietaire(ctx, "supprimer un tarif");
  await supprimerTarif(ctx, id);
  declarerLEcriture();
}

// --- Reprendre une liste de prix déjà existante ----------------------------
//
// Le patron, le 8 août 2026 : *« si l'utilisateur a déjà un fichier Excel ou un
// PDF avec ces lignes de prix, il doit pouvoir le rentrer dans les réglages via
// une touche, et que les prix s'ajoutent automatiquement. »*
//
// **Deux actions, et cette séparation EST la garantie.** La première lit et
// n'écrit rien ; la seconde écrit ce que le patron a validé. Un import en un
// seul geste aurait remplacé ses tarifs par ceux d'un fichier mal lu, sans
// qu'il l'ait vu passer — et ces tarifs-là partent sur les devis de ses clients.

export type ApercuImport =
  | { statut: "refuse"; raison: string }
  | {
      statut: "lu";
      format: "csv" | "excel";
      aCreer: LigneImportee[];
      aMettreAJour: { id: string; avant: TarifExistant; apres: LigneImportee }[];
      inchangees: LigneImportee[];
      ecartees: { contenu: string; raison: string }[];
    };

/** Lit le fichier et dit ce qu'il ferait. **N'écrit rien.** */
export async function analyserFichierTarifsAction(donnees: FormData): Promise<ApercuImport> {
  const ctx = await getCurrentCtx();
  await exigerProprietaire(ctx, "importer une liste de tarifs");

  const fichier = donnees.get("fichier");
  if (!(fichier instanceof File)) return { statut: "refuse", raison: "Aucun fichier reçu." };
  // Une borne franche : au-delà, ce n'est plus une liste de prix, et un fichier
  // de cent mégaoctets tiendrait la mémoire du serveur pour rien.
  if (fichier.size > 5_000_000) {
    return { statut: "refuse", raison: "Ce fichier dépasse 5 Mo. Ce n'est probablement pas une liste de prix." };
  }

  /**
   * **UNE CADENCE, et c'est le seul chemin d'Atlas qui décompresse quelque
   * chose.** Audit du 23 août 2026, constats M4 et M5 réunis : un `.xlsx` est
   * une archive, et la lire coûte — même bornée à trente-deux mégaoctets
   * gonflés (`src/server/import/lire-classeur.ts`). Sans seuil, un propriétaire
   * pouvait déposer le même fichier en boucle et tenir le processeur du
   * serveur.
   *
   * **Posée APRÈS la garde de rôle et la borne de taille**, à dessein : un
   * salarié qui n'a rien à faire ici, ou un fichier de cent mégaoctets, sont
   * refusés sans consommer le seuil de l'artisan qui, lui, importe pour de bon.
   */
  const limite = await verifierLimite(`import-tarifs:${ctx.entrepriseId}`, LIMITES.televersementFichier);
  if (!limite.autorise) return { statut: "refuse", raison: limite.message };

  const lecture = lireFichierTarifs(fichier.name, new Uint8Array(await fichier.arrayBuffer()));
  if (lecture.statut === "refuse") return lecture;

  const existants = await listerTarifs(ctx);
  const rapprochement = rapprocher(
    existants.map((t) => ({ id: t.id, intitule: t.intitule, prix: t.prix, unite: t.unite })),
    lecture.lecture.retenues
  );
  return { statut: "lu", format: lecture.format, ...rapprochement, ecartees: lecture.lecture.ecartees };
}

/**
 * Écrit ce que le patron vient de valider.
 *
 * **Rien n'est repris du navigateur sans être relu.** Les montants sont
 * revalidés ici par la même fonction que la lecture : un aperçu falsifié côté
 * client n'écrira donc pas un prix que le serveur n'aurait pas accepté.
 *
 * Les mises à jour sont désignées par l'identifiant du tarif existant, et
 * `modifierTarif` passe par `withEntreprise` : un identifiant appartenant à une
 * autre entreprise ne modifie rien, silencieusement — c'est l'isolation qui
 * tient, pas une vérification de plus.
 */
export async function appliquerImportTarifsAction(choix: {
  creer: LigneImportee[];
  mettreAJour: { id: string; apres: LigneImportee }[];
}): Promise<{
  crees: number;
  misAJour: number;
  refuses: number;
  /**
   * La liste complète après écriture.
   *
   * Rendue par le serveur plutôt que reconstruite par l'écran : c'est lui qui a
   * écrit, et lui seul sait ce qui l'a été. Un écran qui devine le résultat
   * afficherait un tarif refusé au dernier contrôle comme s'il existait.
   */
  tarifs: TarifExistant[];
}> {
  const ctx = await getCurrentCtx();
  await exigerProprietaire(ctx, "importer une liste de tarifs");

  let crees = 0;
  let misAJour = 0;
  let refuses = 0;

  for (const ligne of choix.creer ?? []) {
    const prix = montantLu(ligne.prix);
    const intitule = ligne.intitule?.trim();
    if (!prix || !intitule) {
      refuses++;
      continue;
    }
    await creerTarif(ctx, { intitule, prix, ...(ligne.unite?.trim() ? { unite: ligne.unite.trim() } : {}) });
    crees++;
  }

  for (const { id, apres } of choix.mettreAJour ?? []) {
    const prix = montantLu(apres.prix);
    if (!prix || !id) {
      refuses++;
      continue;
    }
    await modifierTarif(ctx, id, { prix, ...(apres.unite?.trim() ? { unite: apres.unite.trim() } : {}) });
    misAJour++;
  }

  declarerLEcriture();
  const tarifs = await listerTarifs(ctx);
  return {
    crees,
    misAJour,
    refuses,
    tarifs: tarifs.map((t) => ({ id: t.id, intitule: t.intitule, prix: t.prix, unite: t.unite })),
  };
}

/**
 * Combien de chantiers l'entreprise mène de front.
 *
 * C'est ce nombre qui autorise deux interventions le même jour — le patron :
 * « si j'ai deux équipes dans ma boîte, je peux avoir deux chantiers le
 * 6 août ». La borne est appliquée dans le dépôt, pas ici : zéro équipe rendrait
 * tout jour indisponible sans qu'aucun écran ne dise pourquoi.
 */
/**
 * La périodicité du relevé de TVA : au mois, ou au trimestre.
 *
 * **Ce que cette action enregistre est une DÉCLARATION du patron, pas une
 * déduction de l'application.** Le trimestre n'est ouvert que si la TVA due de
 * l'année précédente est inférieure à 4 000 € — et la TVA due est la collectée
 * MOINS la déductible. Atlas ne connaît que la collectée : il ne voit ni le
 * gazole, ni la tronçonneuse, ni l'assurance. Il ne peut donc pas savoir si le
 * patron y a droit, et il ne doit rien en laisser croire (`CLAUDE.md` §4).
 *
 * C'est son comptable qui sait ; l'écran obéit.
 *
 * **Le retour dit ce que la base porte, jamais ce qui a été demandé.** Une
 * valeur inattendue est ignorée par le dépôt : l'écran doit donc pouvoir
 * revenir sur son affichage optimiste plutôt que de montrer un réglage que la
 * base n'a pas pris.
 */
/**
 * Le rythme du relevé — au mois, ou au trimestre.
 *
 * **La déclaration N'EST PAS UNE PRÉCAUTION ICI : c'est la moitié du geste.**
 *
 * Sa plainte du 26 août 2026 : *« quand je change entre tous les mois et tous
 * les trois mois, c'est pareil, rien ne se passe »*. Il avait raison, et le
 * défaut était là. La base était bien écrite — le réglage se retrouvait au
 * rechargement suivant —, mais l'écran de TVA gardait « Août 2026 » sous les
 * yeux : le navigateur reservait sa copie en cache de `/termines/tva`, et rien
 * ne lui avait dit qu'elle était périmée.
 *
 * **`export const dynamic = "force-dynamic"` ne protège de rien de tout cela**,
 * et c'est le piège : il commande au SERVEUR de recalculer à chaque demande —
 * encore faut-il qu'une demande parte. Sans revalidation, le routeur répond de
 * son cache et le serveur n'est jamais appelé.
 *
 * **Aucun contrôle ne pouvait le voir**, parce qu'ils passaient tous par
 * Réglages puis rouvraient le relevé par une navigation neuve. Une page
 * rouverte est toujours juste ; lui bascule sans quitter l'écran. C'est sa
 * SÉQUENCE qu'il fallait rejouer, pas son geste (`AGENTS.md`).
 *
 * Deux écrans portent ce réglage : le relevé, où le rythme décide du découpage
 * entier, et « Mon entreprise », où la case cochée doit survivre à un retour en
 * arrière. La déclaration les couvre tous les deux (`declarerLEcriture`).
 */
export async function mettreAJourPeriodiciteTvaAction(periodiciteTva: "mensuelle" | "trimestrielle") {
  const ctx = await getCurrentCtx();
  await exigerProprietaire(ctx, "modifier la périodicité du relevé de TVA");
  const e = await mettreAJourEntreprise(ctx, { periodiciteTva });
  declarerLEcriture();
  return { periodiciteTva: e?.periodiciteTva ?? PERIODICITE_TVA_PAR_DEFAUT };
}

/**
 * « Vous facturez » (sa planche du 27 décembre 2026). Un refus revient en
 * valeur, avec sa phrase : le message d'une exception levée ici ne lui
 * arriverait jamais (`HANDOVER.md`, piège 0 ter).
 */
export async function reglerCeQueVousFacturezAction(valeur: unknown): Promise<{ ok: true } | { ok: false; raison: string }> {
  const ctx = await getCurrentCtx();
  await exigerProprietaire(ctx, "dire ce que vous facturez");
  if (!estCeQueLOnFacture(valeur)) return { ok: false, raison: "Ce choix ne se lit pas." };
  try {
    await reglerCeQueVousFacturez(ctx, valeur);
  } catch (err) {
    logger.error("Ce que vous facturez non enregistré", { erreur: err instanceof Error ? err.message : String(err) });
    return { ok: false, raison: "Le changement n'a pas pu être enregistré. Réessayez." };
  }
  declarerLEcriture();
  return { ok: true };
}

/**
 * Changer le moment où la TVA devient exigible — encaissements ou débits.
 *
 * **Arrivée ici le 12 septembre 2026, avec son écran.** Elle vivait dans
 * `termines/tva/actions.ts` parce que le choix se faisait sur le relevé ; sa
 * planche « une seule logique » l'en a sorti, et le réglage a rejoint le rythme
 * dans « Mon entreprise » — deux déclarations faites aux impôts, au même endroit.
 *
 * **Réservée au propriétaire**, à la différence de la saisie d'un règlement : ce
 * choix décide de ce qui part à l'administration pour toute l'entreprise, et il
 * se déclare aux impôts. Un salarié n'a aucune raison d'y toucher.
 */
export async function reglerExigibiliteAction(regime: Exigibilite): Promise<void> {
  const ctx = await getCurrentCtx();
  await exigerProprietaire(ctx, "changer le moment où votre TVA devient exigible");
  await reglerExigibilite(ctx, regime);
  declarerLEcriture();
}

/**
 * Comment un acompte ou un règlement se partage entre les taux (migration
 * 0268, `MethodeDesTaux`). **Réservée au propriétaire**, comme le régime : le
 * choix change la TVA que l'entreprise déclare. La base refuse tout autre mot
 * (`entreprises_methode_des_taux_connue`).
 */
export async function reglerMethodeDesTauxAction(methode: MethodeDesTaux): Promise<void> {
  const ctx = await getCurrentCtx();
  await exigerProprietaire(ctx, "changer la façon dont un règlement se partage entre les taux");
  await reglerMethodeDesTaux(ctx, methode);
  declarerLEcriture();
}

export async function mettreAJourNombreEquipesAction(nombreEquipes: number) {
  const ctx = await getCurrentCtx();
  await exigerProprietaire(ctx, "modifier le nombre d'équipes");
  const e = await mettreAJourEntreprise(ctx, { nombreEquipes });
  declarerLEcriture();
  return { nombreEquipes: e?.nombreEquipes ?? 1 };
}

/**
 * Combien de gens travaillent dans l'entreprise — sa demande du 26 août 2026.
 *
 * **Un compteur séparé de celui des équipes, et c'est tout l'objet du lot.**
 * Celui-ci décide des noms qui se cochent sur une demi-journée de chantier ;
 * celui des équipes décide de combien de chantiers tiennent dans une journée.
 * Les deux n'ont aucune raison de coïncider.
 *
 * **Le repli est ZÉRO en cas d'entreprise absente**, et non un : rendre « 1 »
 * ferait apparaître une ligne à nommer là où l'on ne sait rien.
 */
export async function mettreAJourNombreSalariesAction(nombreSalaries: number) {
  const ctx = await getCurrentCtx();
  await exigerProprietaire(ctx, "modifier le nombre de salariés");
  const e = await mettreAJourEntreprise(ctx, { nombreSalaries });
  declarerLEcriture();
  return { nombreSalaries: e?.nombreSalaries ?? 0 };
}

/**
 * « Vous, sur les chantiers » (migration 0216, planche `case-patron.html`).
 *
 * Le planning le relit à son prochain chargement : la ligne « Vous » s'y ajoute
 * aux noms d'une demi-journée, et il compte parmi les gens.
 */
export async function poserPatronSurLesChantiersAction(oui: boolean) {
  const ctx = await getCurrentCtx();
  await exigerProprietaire(ctx, "dire si vous allez sur les chantiers");
  const pose = await poserPatronSurLesChantiers(ctx, oui === true);
  declarerLEcriture();
  return { patronSurLesChantiers: pose };
}

/**
 * Le nom qu'il se donne sur la ligne « Vous » (migration 0217) : sa demande du
 * 7 décembre 2026, *« si l'utilisateur a envie de mettre son prénom plutôt que
 * vous »*. Le patron seul, comme le nom d'un salarié.
 */
export async function nommerLePatronAction(nom: string) {
  const ctx = await getCurrentCtx();
  await exigerProprietaire(ctx, "changer votre nom sur le planning");
  const pose = await nommerLePatron(ctx, typeof nom === "string" ? nom : null);
  declarerLEcriture();
  return { nom: pose };
}

/**
 * Noter qu'une équipe n'est pas là, et la retirer de la capacité ces jours-là.
 *
 * *Le patron, le 14 août 2026 : « une équipe qui doit partir en déplacement
 * pour cinq jours ».* Retenu sur maquette (`docs/maquettes/55`, proposition A).
 *
 * **Les refus se RENDENT, ils ne se lèvent pas.** Le message d'une exception
 * levée par une action serveur n'atteint jamais l'écran du patron : Next.js le
 * remplace en production par un identifiant opaque, et son banc sert une
 * version bâtie (`AGENTS.md`). Chaque refus revient donc en valeur, avec sa
 * phrase — et c'est la MÊME règle que l'écran, jamais une seconde
 * (`src/lib/absences-equipe.ts`).
 */
export type ResultatAbsence =
  | {
      ok: true;
      id: string;
      /**
       * Les chantiers d'où cette personne vient d'être retirée par le congé.
       *
       * Vide dans l'immense majorité des cas — un congé posé à l'avance ne
       * défait rien. Non vide, c'est une nouvelle que l'écran DOIT dire
       * (`ARCHITECTURE.md` §294).
       */
      chantiersLiberes: { id: string; nom: string }[];
    }
  | { ok: false; raison: string };

export async function noterAbsenceAction(formData: FormData): Promise<ResultatAbsence> {
  const rang = Number(formData.get("rang"));
  const premierJour = String(formData.get("premierJour") ?? "").trim();
  const dernierJour = String(formData.get("dernierJour") ?? "").trim();
  const motif = String(formData.get("motif") ?? "").trim() || null;
  // La nature (congé, maladie…) : relue par le dépôt, une valeur inconnue n'en est pas une.
  const nature = String(formData.get("nature") ?? "").trim() || null;

  // **Rejouée au serveur, même si l'écran l'a déjà vue.** Un écran n'est pas
  // une garde : il suffit d'une requête écrite à la main pour poser une absence
  // à l'envers, qui n'occuperait alors aucun jour et rendrait la capacité
  // fausse en silence.
  const refus = refusDeLAbsence(premierJour, dernierJour);
  if (refus) return { ok: false, raison: phraseDuRefus(refus) };

  const ctx = await getCurrentCtx();
  await exigerProprietaire(ctx, "noter l'absence d'une équipe");
  // Un plus d'« Entreprise » (10 septembre 2026) : l'écran le montre, la garde le tient.
  await exigerFonction(ctx, "absences", "noter l'absence d'une équipe");

  // **Les bornes de demi-journée, son choix D2 du 8 septembre 2026.** Absentes
  // de la requête, elles valent la journée entière : le geste courant n'a rien
  // à envoyer de plus qu'avant.
  const premierDemi = String(formData.get("premierDemi") ?? "").trim() || null;
  const dernierDemi = String(formData.get("dernierDemi") ?? "").trim() || null;

  const ligne = await noterAbsenceEquipe(ctx, {
    rang,
    premierJour,
    dernierJour,
    premierDemi,
    dernierDemi,
    motif,
    nature,
  });
  if (!ligne) return { ok: false, raison: "Cette équipe n\u2019existe pas." };
  declarerLEcriture();
  // **Ce que le congé a défait remonte jusqu'à l'écran** — sa consigne du
  // 8 septembre 2026, « pas de pansement, corrige à la racine ». Retirer une
  // affectation devenue fausse est la bonne réponse ; la retirer EN SILENCE
  // laisserait une demi-journée passer de « Julien » à personne sans qu'il
  // l'apprenne, et un chantier sans personne est ce qu'on veut éviter.
  return { ok: true, id: ligne.id, chantiersLiberes: ligne.chantiersLiberes };
}

/**
 * Retirer une absence notée par erreur.
 *
 * `false` veut dire « la ligne n'a pas bougé » — filtrée par la RLS, ou déjà
 * retirée. L'écran doit alors la remettre plutôt que de la faire disparaître à
 * tort : une absence effacée sans l'être rendrait des dates que le patron croit
 * bloquées (`ARCHITECTURE.md` §48).
 */
export async function retirerAbsenceAction(id: string): Promise<{ ok: boolean }> {
  const ctx = await getCurrentCtx();
  await exigerProprietaire(ctx, "retirer l'absence d'une équipe");
  await exigerFonction(ctx, "absences", "retirer l'absence d'une équipe");
  const ligne = await retirerAbsenceEquipe(ctx, id);
  if (ligne) declarerLEcriture();
  return { ok: Boolean(ligne) };
}

/**
 * L'état d'une personne pour UN jour du planning — la feuille « Salarié
 * absent », sa planche C du 27 octobre 2026.
 *
 * **Seul ce jour bouge** : une période qui le traverse se coupe autour de lui
 * (`absenceDuJour`). Les refus se rendent, comme pour `noterAbsenceAction`.
 */
export type ResultatAbsenceDuJour =
  | { ok: true; retirees: string[]; posees: AbsenceEnregistree[]; chantiersLiberes: { id: string; nom: string }[] }
  | { ok: false; raison: string };

const MOMENTS_DU_JOUR = ["matin", "apres_midi", "journee"] as const;

export async function absenceDuJourAction(
  rang: number,
  jour: string,
  moment: MomentDuJour | null,
  /** La nature de ce jour : sans elle, le jour n'en a pas (le dépôt la relit). */
  nature: string | null = null
): Promise<ResultatAbsenceDuJour> {
  const refus = refusDeLAbsence(jour, jour);
  if (refus) return { ok: false, raison: phraseDuRefus(refus) };
  // Un écran n'est pas une garde : un moment inconnu ne devient pas une journée.
  if (moment !== null && !MOMENTS_DU_JOUR.includes(moment)) return { ok: false, raison: "Ce moment n\u2019existe pas." };

  const ctx = await getCurrentCtx();
  await exigerProprietaire(ctx, "noter l'absence d'une équipe");
  await exigerFonction(ctx, "absences", "noter l'absence d'une équipe");

  const r = await absenceDuJour(ctx, { rang, jour, moment, nature });
  if (!r) return { ok: false, raison: "Cette équipe n\u2019existe pas." };
  declarerLEcriture();
  return { ok: true, ...r };
}

/**
 * Va chercher le code neuf, sans quitter l'application.
 *
 * **Pourquoi ce bouton existe, et pourquoi il vaut son risque.** Trois soirées
 * ont été perdues sur le même malentendu : le patron essaie des correctifs
 * livrés une heure plus tôt, ne voit aucun changement, et conclut — légitimement
 * — que rien n'a été corrigé. L'espace de travail ne récupère le code neuf
 * qu'au DÉMARRAGE (`postStartCommand`) ; recharger la page du navigateur ne le
 * redémarre pas, et rien ne le disait.
 *
 * Le 6 août 2026, au troisième signalement : « tu as corrigé aucun problème, ou
 * alors j'ai quelque chose à faire pour que le terminal ouvre la dernière mise
 * à jour ? » La question était juste, et la réponse était oui — ce qui est une
 * mauvaise réponse. Elle n'a plus lieu d'être.
 *
 * **Banc d'essai uniquement, ET propriétaire uniquement.** Une application
 * déployée ne se met pas à jour elle-même en tirant du code : ce serait une
 * porte d'entrée. Deux gardes, dans cet ordre, et l'ordre compte.
 *
 * ── CE QUE LE 25 AOÛT 2026 A CORRIGÉ (constat M12) ──────────────────────────
 *
 * **1. N'IMPORTE QUEL COMPTE CONNECTÉ POUVAIT LA DÉCLENCHER.** La seule garde
 * était `getCurrentCtx()` : un simple membre — un salarié à qui l'on a ouvert
 * un accès — pouvait tirer du code et jouer des migrations sur le banc du
 * patron. Ce geste change ce que l'application sert ; il appartient à celui à
 * qui elle appartient.
 *
 * **2. `ATLAS_PROFIL=banc` ÉTAIT IGNORÉ.** La garde lisait `ATLAS_BANC_ESSAI`
 * en direct, alors que `src/profil-banc.ts` est la seule fonction qui décide de
 * ce qu'est un banc, et qu'elle reconnaît les deux marques.
 * `.devcontainer/demarrer.sh` ne pose que `ATLAS_PROFIL` : le bouton refusait
 * donc sur un banc reconnu partout ailleurs. Une reconnaissance recopiée finit
 * toujours par diverger de l'originale (`CLAUDE.md` §3).
 *
 * **Le rôle est vérifié AVANT le banc**, et le banc avant le script. Ainsi une
 * suite peut éprouver le refus de rôle sans qu'un `git pull` puisse partir.
 *
 * La prudence vit dans `mettre-a-jour.sh`, déjà éprouvé : jamais par-dessus du
 * travail non enregistré, jamais en forçant, jamais sur un dépôt injoignable.
 */
export type ResultatMiseAJour = { succes: true; etat: string; message: string } | { succes: false; erreur: string };

export async function mettreAJourApplicationAction(): Promise<ResultatMiseAJour> {
  const ctx = await getCurrentCtx();
  await exigerProprietaire(ctx, "mettre à jour l'application");

  if (!estBancDEssai()) {
    return { succes: false, erreur: "La mise à jour depuis l'écran n'existe que sur le banc d'essai." };
  }

  const { execFile } = await import("node:child_process");
  const { promisify } = await import("node:util");
  const executer = promisify(execFile);
  const racine = process.cwd();

  try {
    const { stdout } = await executer("bash", [`${racine}/.devcontainer/mettre-a-jour.sh`, racine], {
      timeout: 120_000,
    });
    // L'issue est déjà notée : le script l'écrit lui-même, pour l'allumage
    // comme pour ce bouton (18 novembre 2026). Seul un script qui n'a pas pu
    // aller au bout la laisse à noter ici, plus bas.
    const etat = stdout.trim().split("\n").pop() ?? "";

    if (etat.startsWith("impossible")) {
      return { succes: false, erreur: `Mise à jour ${etat}` };
    }

    // ─────────────────────────────────────────────────────────────────────────
    // **LA BASE SE RATTRAPE MÊME QUAND LE CODE N'A PAS BOUGÉ — 13 septembre
    // 2026, et c'est la racine de sa panne du soir.**
    //
    // Ce rattrapage vivait sous un `if (etat === "faite")` : on ne migrait que
    // l'appui qui ramenait du code neuf. Cette condition prétend dire « la base
    // est en retard » ; elle dit autre chose, et l'écart l'a laissé sans issue :
    // une migration qui échoue (base pas encore levée, `node_modules` amputé)
    // n'était JAMAIS retentée — l'appui suivant lisait « déjà à jour » et ne
    // migrait pas. Plus aucun bouton ne rattrapait sa base ; « Planning » et
    // « Terminés » restaient tombés, pendant que « Chantiers » tenait debout.
    //
    // **Le rejeu ne coûte rien et ne détruit rien** : `run-migrations.ts` tient
    // la table `_migrations` et saute ce qui est déjà appliqué.
    //
    // **Et il passe par le rôle PROPRIÉTAIRE, avec son échec dit.** Lancé avec
    // la variable ambiante, il tournait sous `atlas_app` — qui n'a aucun droit
    // de créer une table —, et le `.catch(() => undefined)` faisait disparaître
    // l'échec : le patron lisait « Mise à jour récupérée », puis un écran
    // tombait sur une table absente sans que rien ne relie les deux (9 août).
    const migrations = lireIssueMigrations(
      await executer("bash", [`${racine}/.devcontainer/appliquer-migrations.sh`, racine], {
        timeout: 180_000,
      })
        .then((r) => r.stdout.trim().split("\n").pop() ?? "")
        .catch((e) => `échec : ${e instanceof Error ? e.message : String(e)}`)
    );

    if (!migrations.faites) {
      // Échec de la base : le dire tel quel. Une demi-vérité sur cet écran
      // envoie chercher la panne au mauvais endroit.
      return {
        succes: true,
        etat,
        message:
          `LA BASE N'A PAS SUIVI : ${migrations.raison}. ` +
          `Les écrans qui touchent une table neuve vont tomber : c'est ça, et rien d'autre.`,
      };
    }

    if (etat === "faite") {
      // **La version RAPIDE ne se recompile jamais**, et ce message le
      // promettait. La règle — quoi dire, et s'il faut couper le serveur pour
      // que le code neuf soit servi — vit dans `src/lib/issue-mise-a-jour.ts`,
      // où elle s'éprouve sans base ni serveur.
      //
      // `NODE_ENV` tranche sans ambiguïté : `next start` impose `production`,
      // c'est écrit dans `demarrer.sh`.
      const issue = issueApresMiseAJour({
        versionBatie: process.env.NODE_ENV === "production",
        veilleurPresent: veilleurEnVie(),
        suffixeVersion: await suffixeVersion(),
      });
      if (issue.couperLeServeur) programmerReconstruction();
      return { succes: true, etat, message: issue.message };
    }

    // **Le code était à jour, la base non.** C'est exactement sa panne du
    // 13 septembre : rien à récupérer, et pourtant deux écrans par terre. Lui
    // rendre « Vous étiez déjà à jour » ici serait lui cacher la réparation
    // qu'il vient de déclencher — il repartirait chercher ailleurs.
    if (migrations.rattrapees > 0) {
      return {
        succes: true,
        etat,
        message: `La base avait ${migrations.rattrapees} version(s) de retard : c'est réparé. Rechargez la page.`,
      };
    }

    return { succes: true, etat, message: `Vous étiez déjà à jour${await suffixeVersion()}.` };
  } catch (e) {
    const raison = e instanceof Error ? e.message.slice(0, 200) : "la mise à jour a échoué";
    await noterIssue(`impossible : ${raison}`);
    return { succes: false, erreur: raison };
  }
}

/**
 * L'issue du dernier essai, déposée là où elle survit à la réponse.
 *
 * **Pourquoi un fichier et pas seulement la réponse de l'action.** Tirer le
 * code neuf remplace des centaines de fichiers sous le serveur en train de
 * tourner : il se recompile aussitôt, et la réponse en cours de route est
 * coupée. Le patron a donc lu « La mise à jour n'a pas abouti » sur une mise à
 * jour qui, elle, avait parfaitement abouti — et il est reparti redémarrer un
 * espace qui n'en avait pas besoin.
 *
 * L'issue est écrite AVANT que quoi que ce soit puisse couper la réponse.
 * L'écran la relit au rendu suivant : la vérité ne dépend plus d'une connexion
 * qui tient.
 *
 * **Dans `/tmp`, jamais dans le dépôt** — un fichier déposé à la racine rendrait
 * l'arbre git sale, et `mettre-a-jour.sh` refuserait *toutes* les mises à jour
 * suivantes en disant « des modifications non enregistrées sont présentes ».
 * Le remède aurait créé la panne, définitivement.
 */
/**
 * Coupe le serveur bâti — après avoir rendu sa réponse.
 *
 * **Le délai n'est pas une précaution vague** : sans lui, on tuerait le
 * processus en train d'écrire la réponse, et le patron lirait un échec sur une
 * mise à jour réussie — le malentendu exact que cet écran existe pour éteindre.
 *
 * Détaché et délié : l'ordre doit survivre à la mort de celui qui le donne.
 *
 * Le motif ne vise QUE la version bâtie (`next-server`, `next start`) : un
 * `next dev` n'a rien à faire ici, et cette branche ne s'exécute de toute façon
 * qu'en production.
 */
function programmerReconstruction(): void {
  void import("node:child_process").then(({ spawn }) => {
    const enfant = spawn(
      "bash",
      ["-c", 'sleep 3; pkill -f "[n]ext(-server| start)" 2>/dev/null || true'],
      { detached: true, stdio: "ignore" }
    );
    enfant.unref();
  });
}

// Non exporté : un module `"use server"` n'expose QUE des fonctions async — une
// constante exportée ici fait échouer la compilation.
const FICHIER_ISSUE = "/tmp/atlas-mise-a-jour.txt";

async function noterIssue(etat: string): Promise<void> {
  try {
    const { writeFile } = await import("node:fs/promises");
    await writeFile(FICHIER_ISSUE, `${heureDite(new Date())}, ${etat}\n`, "utf8");
  } catch {
    // Ne jamais faire échouer une mise à jour parce qu'on n'a pas pu noter son
    // issue : le journal sert le diagnostic, il ne commande rien.
  }
}

/**
 * Ce que le dernier essai a donné, pour l'écran. `null` si aucun essai.
 *
 * **RÉSERVÉE AU PROPRIÉTAIRE, comme le geste qu'elle raconte — constat F1.**
 *
 * Un module `"use server"` transforme chaque fonction exportée en point
 * d'entrée réseau : celle-ci se laissait donc appeler par n'importe qui, sans
 * même une session, et rendait le contenu de `/tmp/atlas-mise-a-jour.txt`. Ce
 * fichier ne porte pas que « faite » : sur un échec, il porte
 * `impossible : ${message}` — les deux cents premiers caractères de ce que
 * `execFile` a levé, c'est-à-dire un chemin sur le disque et ce que `git` a
 * écrit sur sa sortie d'erreur.
 *
 * L'écran, lui, ne l'appelle que derrière `role === "proprietaire"` : la garde
 * ne retire donc rien à personne. C'est exactement la leçon de M12 — cacher un
 * bouton ne protège pas l'action qui est dessous, et la seule frontière qui
 * tienne est celle que la fonction pose elle-même.
 *
 * **Elle LÈVE plutôt que de rendre `null`**, et c'est délibéré : `null` veut
 * déjà dire « aucun essai encore ». Confondre « rien à dire » et « je vous le
 * refuse » rendrait un appel hostile indiscernable d'un espace tout neuf.
 */
export async function derniereIssueMiseAJour(): Promise<string | null> {
  const ctx = await getCurrentCtx();
  await exigerProprietaire(ctx, "lire l'issue de la dernière mise à jour");

  try {
    const { readFile } = await import("node:fs/promises");
    return (await readFile(FICHIER_ISSUE, "utf8")).trim() || null;
  } catch {
    return null;
  }
}

/**
 * La version obtenue, dite par le bouton lui-même.
 *
 * « Vous étiez déjà à jour » ne prouve rien tout seul — c'est précisément la
 * phrase qu'affiche un espace resté en arrière. Nommer le commit obtenu permet
 * de le comparer à celui annoncé dans le message de livraison, sans terminal.
 *
 * Non exporté : un module `"use server"` n'expose que des fonctions appelables
 * depuis le navigateur, et celle-ci n'a aucune raison de l'être.
 */
async function suffixeVersion(): Promise<string> {
  const version = await versionExecutee();
  return version ? `, version ${version}` : "";
}

// ─── L'APPRENTI DANS L'ÉQUIPE ───────────────────────────────────────────────
//
// Sa planche du 9 décembre 2026, choisie et codée le même soir
// (`appli/soignee/apprentie-ecole.html`). Le patron seul, comme le nom d'un
// salarié ; ses jours d'école sont des absences, donc un plus d'« Entreprise »
// comme elles (`exigerFonction`). Les refus se RENDENT (`AGENTS.md`).

/** L'interrupteur « En apprentissage » d'une ligne d'Équipe. */
export async function basculerApprentissageAction(
  rang: number,
  oui: boolean
): Promise<{ ok: true; enApprentissage: boolean; couleurEcole: string | null } | { ok: false; raison: string }> {
  const ctx = await getCurrentCtx();
  await exigerProprietaire(ctx, "dire qu'un salarié est en apprentissage");
  await exigerFonction(ctx, "absences", "dire qu'un salarié est en apprentissage");
  if (!Number.isInteger(rang) || rang < 1) return { ok: false, raison: "Ce salarié est introuvable." };
  const pose = await poserEnApprentissage(ctx, rang, oui === true, jourIso(new Date()));
  declarerLEcriture();
  return { ok: true, ...pose };
}

/**
 * « Valider » dans la fiche de l'apprenti : son nom, et ses périodes d'école
 * à venir, relues par la MÊME règle que l'écran (`relirePeriodesDEcole`).
 */
export async function validerFicheApprentiAction(
  rang: number,
  nom: string,
  periodesSaisies: PeriodeSaisie[]
): Promise<
  | { ok: true; nom: string | null; periodes: PeriodeDEcole[]; chantiersLiberes: { id: string; nom: string }[] }
  | { ok: false; raison: string }
> {
  const ctx = await getCurrentCtx();
  await exigerProprietaire(ctx, "noter les jours d'école d'un apprenti");
  await exigerFonction(ctx, "absences", "noter les jours d'école d'un apprenti");
  if (!Number.isInteger(rang) || rang < 1) return { ok: false, raison: "Ce salarié est introuvable." };
  if (!Array.isArray(periodesSaisies)) return { ok: false, raison: "Les périodes ne se lisent pas." };
  const relues = relirePeriodesDEcole(
    periodesSaisies.map((p) => ({ premierJour: String(p?.premierJour ?? ""), dernierJour: String(p?.dernierJour ?? "") }))
  );
  if (!relues.ok) return relues;

  const nomme = await nommerEquipe(ctx, rang, typeof nom === "string" ? nom : null);
  const pose = await remplacerJoursDEcole(ctx, rang, relues.periodes, jourIso(new Date()));
  if (!pose) return { ok: false, raison: "Ce salarié est introuvable." };
  declarerLEcriture();
  return { ok: true, nom: nomme.nom, periodes: relues.periodes, chantiersLiberes: pose.chantiersLiberes };
}

/** La couleur des jours d'école d'un apprenti, dans « Couleurs » au planning. */
export async function poserCouleurEcoleAction(
  rang: number,
  couleur: string
): Promise<{ ok: true; couleur: string } | { ok: false; raison: string }> {
  const ctx = await getCurrentCtx();
  await exigerProprietaire(ctx, "changer la couleur des jours d'école");
  const r = await poserCouleurEcole(ctx, rang, typeof couleur === "string" ? couleur : "");
  if (r.ok) declarerLEcriture();
  return r;
}

/**
 * « Importer le calendrier de l'école » : Cause lit le PDF ou la photo du
 * calendrier d'alternance, et RENVOIE les périodes qu'il y a lues. Rien ne
 * s'écrit ici : elles reviennent dans la fiche, il les vérifie, et seul le
 * « Valider » de la fiche les enregistre (`validerFicheApprentiAction`).
 *
 * **Le document n'est pas gardé** : la planche du 9 décembre 2026 ne le
 * garde pas, et le ranger demanderait un lieu, une durée et un retrait que
 * personne n'a décidés. Il se relit en mémoire et s'oublie.
 *
 * **Les mêmes portes que les papiers de véhicule** : PDF, JPEG ou PNG, 8 Mo
 * au plus (`refusDuDocumentVehicule`), le PDF ouvert et compté
 * (`refusDuPdfDepose`), la photo par la porte commune qui en vérifie la
 * signature (`preparerPhotoEntrante`), et le limiteur des téléversements.
 * Chaque refus se RENVOIE ; une panne imprévue se journalise avant de rendre
 * sa phrase (`AGENTS.md`).
 */
export async function lireCalendrierEcoleAction(
  formData: FormData
): Promise<{ ok: true; periodes: PeriodeDEcole[] } | { ok: false; raison: string }> {
  const ctx = await getCurrentCtx();
  await exigerProprietaire(ctx, "importer le calendrier de l'école");
  await exigerFonction(ctx, "absences", "importer le calendrier de l'école");
  try {
    const fichier = formData.get("fichier");
    if (!(fichier instanceof File)) return { ok: false, raison: "Aucun fichier reçu." };
    const mime = fichier.type.split(";")[0].trim().toLowerCase();
    const refus = refusDuDocumentVehicule(mime, fichier.size);
    if (refus) return { ok: false, raison: refus };
    const limite = await verifierLimite(`televersement:${ctx.entrepriseId}`, LIMITES.televersementFichier);
    if (!limite.autorise) return { ok: false, raison: limite.message };

    let octets: Buffer;
    let mimeLu: string;
    if (mime === "application/pdf") {
      const brut = new Uint8Array(await fichier.arrayBuffer());
      // Le plafond de l'attestation, hérité d'office jusqu'au 16 décembre
      // 2026 et gardé tel quel : le sien reste à trancher (`TODO.md`).
      const refusPdf = await refusDuPdfDepose(brut, ATTESTATION_MAX_PAGES);
      if (refusPdf) return { ok: false, raison: refusPdf };
      octets = Buffer.from(brut);
      mimeLu = mime;
    } else {
      const prete = await preparerPhotoEntrante(fichier, "calendrier de l'école");
      if (!prete.ok) return { ok: false, raison: prete.raison };
      octets = Buffer.from(prete.photo.octets);
      mimeLu = prete.photo.mimeType;
    }

    return await lireCalendrierEcole(octets.toString("base64"), mimeLu);
  } catch (err) {
    logger.error("Lecture du calendrier de l'école impossible", {
      erreur: err instanceof Error ? err.message : String(err),
    });
    return { ok: false, raison: "Le calendrier n'a pas pu être lu. Réessayez, ou saisissez les périodes à la main." };
  }
}
