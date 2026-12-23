import { arretQuiRange, gardeJusquAu, refusDArret, refusDExercice, refusDuDossierCompose, type FenetreDuDossier } from "@/lib/pour-mon-comptable";
import { MOIS_FIN_PAR_DEFAUT } from "@/lib/exercice";
import { encaisseDuDossier, refusDeLaCaisse, registreDesVentes, acompteFige, reglementDe, type ReglementDuDossier } from "@/lib/dossier-du-comptable";
import { correctionsDuDossier, entreParSaLigne, entreeDuReglement, ligneDuReglement, type LigneDuReglement } from "@/lib/ecritures-correctives";
import { marcheAvecLesRectifications, rectificationsDuDossier, rectificationsEcrites, type PiecesDuDossier, type ReglagesDuDossier } from "@/lib/rectifications";
import { annulationsAuRegistre } from "@/lib/annulations-au-registre";
import { correctionsDeLEntreprise, nomsDesReglements } from "./repositories/ecritures-correctives";
import { ecrituresDuDossier, ecrituresEquilibrees, enIso885915, libelleDuCompte, nomDuFec, texteDuFec } from "@/lib/fec-import";
import { feuillesDuDossier } from "@/lib/excel-du-dossier";
import { ecrireClasseur, type Feuille } from "@/lib/xlsx";
import { withEntreprise } from "./db/with-entreprise";
import { logger } from "./logger";
import { enregistrerObjet, lireObjet, supprimerObjet } from "./storage";
import { getEntreprise } from "./repositories/entreprises";
import { piecesDesAcomptes } from "./repositories/factures-d-acompte";
import { liaisonDeLEntreprise, lignesDesReglements } from "./repositories/banque";
import { leDossier, ligneAJustifier, pieceDeLaLigne, type EcritureDeLEntree, type LigneDuReleve } from "./repositories/pour-mon-comptable";
import { caisseAvant, comptesDuDossier, ligneComptable, numerosDesEntrees, piecesDesDossiersRanges, reglagesDeLEntreprise, reglagesLus, type Contexte } from "./repositories/lignes-comptables";
import { lireLesRectifications } from "./repositories/rectifications";
import { dossierEnCours, instantDeLaBase, rangerDossier } from "./repositories/dossiers-comptables";
import { facturesDuDossier, reglementsDuDossierLus } from "./repositories/ventes-du-dossier";
import { composerDossierComptable, type Fichier, type LignePourLeDossier, type PieceDeLaLigne } from "./pdf/dossier-comptable-pdf";
import type { Ctx } from "./repositories/context";
import { jourIso } from "@/lib/jour";

/**
 * ARRÊTER LE DOSSIER : lot 3 de « Pour mon comptable », et ses trois fichiers
 * depuis le 24 novembre 2026.
 *
 * Sa règle du 24 octobre 2026 : *« l'utilisateur décide quand il veut
 * l'arrêter, avec une touche »*. Le dossier va du lendemain du précédent
 * arrêt (ou, pour le premier, du jour qu'il choisit) jusqu'au jour choisi ;
 * il est refusé tant qu'une ligne de cette période attend sa pièce ; il sort
 * en PDF, en Excel et en FEC d'import, rangés ensemble, et ne s'efface plus.
 *
 * **Les trois sortent du même modèle, au même instant** : la catégorie et le
 * numéro de compte de chaque ligne, le numéro de sa pièce, son hors taxe et sa
 * TVA se calculent ici une fois (`src/lib/dossier-du-comptable.ts`), puis
 * chaque fichier les écrit. Deux calculs finiraient par donner au comptable
 * deux chiffres pour la même ligne.
 */

export type ResultatArret = { ok: true; id: string } | { ok: false; raison: string };

/**
 * Le dossier composé, pas encore rangé : ce que l'aperçu montre, et ce que
 * l'arrêt range tel quel. Le FEC reste ici en texte : l'aperçu le lit en
 * colonnes, le rangement l'écrit en ISO 8859-15.
 */
export type DossierCompose = {
  du: string;
  au: string;
  /** L'instant pris avant de lire (`instantDeLaBase`) : ce qui est saisi après va au dossier suivant. */
  arreteLe: Date;
  gardeJusquAu: string;
  pdf: Uint8Array;
  excel: Uint8Array;
  feuilles: Feuille[];
  fec: string;
  /**
   * Les lignes du relevé qui attendent encore leur pièce : elles ne sont PAS
   * dans les trois fichiers. L'aperçu le dit (sa demande du 4 décembre 2026) ;
   * l'arrêt refuse tant qu'il en reste une.
   */
  enAttente: number;
  /** Ce que l'arrêt garde pour qu'une ligne se corrige ensuite : ses réglages, et le numéro de chaque pièce (migration 0258). */
  reglages: ReglagesDuDossier;
  pieces: PiecesDuDossier;
  /** Les écritures du FEC qui ne tombent pas juste : l'arrêt refuse s'il y en a une. */
  desequilibrees: string[];
};
export type ResultatComposition = { ok: true; dossier: DossierCompose } | { ok: false; raison: string };

/**
 * Un fichier rangé, lu dans le stockage. Une pièce disparue n'empêche pas le
 * dossier : sa place le dit sur le PDF, et le journal dit pourquoi.
 */
async function lire(cle: string, nature: Fichier["nature"]): Promise<Fichier | null> {
  try {
    return { octets: new Uint8Array(await lireObjet(cle)), nature };
  } catch (err) {
    logger.warn("Une pièce du dossier du comptable est introuvable dans le stockage", {
      erreur: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}

/**
 * Le fichier qui justifie la ligne. Lequel, c'est `pieceDeLaLigne` qui le dit,
 * pour le dossier comme pour la page du comptable : deux choix finiraient par
 * poser deux pièces différentes. Un tableur n'en a pas (il ne se pose pas dans
 * un PDF : la ligne garde sa pièce réécrite).
 */
async function original(l: LigneDuReleve): Promise<Fichier | null> {
  const o = pieceDeLaLigne(l);
  return o ? lire(o.cle, o.nature === "pdf" ? "pdf" : "image") : null;
}

/** L'entrée telle que les trois fichiers la lisent (`ligneComptable`), avec sa pièce pour les pages du PDF. */
async function pourLeDossier(l: LigneDuReleve, ref: string, x: Contexte, ecriture: EcritureDeLEntree): Promise<LignePourLeDossier> {
  const piece: PieceDeLaLigne | null =
    l.justification === "ticket" && l.ticket
      ? {
          genre: "ticket",
          fournisseur: l.ticket.fournisseur,
          facture: l.ticket.facture,
          date: l.ticket.dateAchat,
          totalTtc: l.ticket.totalTtc,
          // Autoliquidée, la facture ne porte aucune TVA payée : sa déductible
          // est l'autoliquidation, qui se dit à part sur le ticket réécrit.
          tva: l.ticket.tvaAutoliquidee !== null ? null : l.ticket.tvaDeductible,
          autoliquidee: l.ticket.tvaAutoliquidee,
          photo: await original(l),
          photoNette: l.ticket.photoNetteCle ? await lire(l.ticket.photoNetteCle, "image") : null,
          lignes: l.ticket.lignesImprimees,
        }
      : l.justification === "facture" && l.factureRecue
        ? { genre: "facture", societe: l.factureRecue.societe, nom: l.factureRecue.nom, totalTtc: l.factureRecue.totalTtc, fichier: await original(l) }
        : l.justification === "facture_hors_atlas" && l.pieceJointe
          ? { genre: "facture-hors-atlas", sortie: l.sens === "sortie", totalTtc: l.pieceJointe.total, fichier: await original(l) }
          : l.factureEmise
            ? { genre: "facture-emise", numero: l.factureEmise.numero }
            : l.acompteRecu
              ? { genre: "acompte", devis: l.acompteRecu.devis }
              : null;
  return { ...ligneComptable(l, ref, x, ecriture), piece, ticketPerdu: l.justification === "ticket_perdu", motif: l.justification === "motif" ? l.motif : null, ecart: l.ecart };
}

/**
 * VOIR LE DOSSIER AVANT DE L'ARRÊTER — sa demande du 30 novembre 2026 : *« ça
 * serait bien de pouvoir voir le document comptable avant de l'arrêter et de
 * l'envoyer au comptable, car s'il y a une erreur, comment on la corrige ? »*
 * (planche `appli/soignee/apercu-du-dossier.html`, validée le 1er décembre).
 *
 * **Une seule composition pour l'aperçu et pour l'arrêt** : les mêmes refus,
 * les mêmes trois fichiers. Une seule différence, sa demande du 4 décembre
 * 2026 : des lignes qui attendent leur pièce n'empêchent pas l'aperçu (elles
 * restent hors des fichiers, et `enAttente` les compte), mais l'arrêt. Rien n'est écrit, ni dans la base ni dans le
 * stockage ; un dossier rangé, lui, ne change plus (0144).
 */
export async function composerLeDossier(ctx: Ctx, demande: { du: string | null; au: string; maintenant: Date }): Promise<ResultatComposition> {
  // L'instant de l'arrêt se prend AVANT toute lecture : ce qui est saisi
  // pendant que le dossier se compose va au suivant (`dansLeDossier`).
  const [enCours, arreteLe, entreprise] = await Promise.all([dossierEnCours(ctx, demande.maintenant), instantDeLaBase(ctx), getEntreprise(ctx)]);
  // Le début ne se choisit qu'au PREMIER dossier ; ensuite, c'est le lendemain
  // du précédent, et rien d'autre : deux dossiers ne couvrent jamais un même jour.
  const du = enCours.premier && demande.du ? demande.du : enCours.du;
  const aujourdhui = jourIso(demande.maintenant);
  const refus = refusDArret({ du, au: demande.au, aujourdhui }) ?? refusDExercice({ du, au: demande.au, moisFin: entreprise?.moisFinExercice ?? MOIS_FIN_PAR_DEFAUT });
  if (refus) return { ok: false, raison: refus };
  const fenetre: FenetreDuDossier = { du, au: demande.au, debut: enCours.debut, apres: enCours.apres, jusqua: arreteLe };

  // Une ligne qui attend sa pièce n'entre dans aucun des trois fichiers :
  // l'aperçu montre le dossier tel qu'il est, et dit combien attendent (sa
  // planche du 4 décembre 2026). C'est l'arrêt qui refuse, pas la composition.
  const lu = await leDossier(ctx, fenetre);
  const entrees = lu.entrees.filter((e) => !ligneAJustifier(e.l));
  const enAttente = lu.entrees.length - entrees.length;

  // **Chaque achat entre par sa pièce, la banque ne fait que le payer** (sa
  // règle du 20 décembre 2026) : un ticket sans sa ligne dans ce dossier y
  // entre seul, et la ligne d'un ticket dit ce qu'elle en écrit.
  const { tickets, arrets } = lu;

  const [liaison, lignesDesPaiements, toutesLesCorrections] = await Promise.all([liaisonDeLEntreprise(ctx), lignesDesReglements(ctx), correctionsDeLEntreprise(ctx)]);
  // Ce que les dossiers d'avant ont écrit, tel qu'ils l'ont écrit : leurs
  // numéros de pièce, leur caisse, et leurs lignes corrigées depuis.
  const { rectifiees, dejaRangees, caisseDAvant } = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const toutes = await lireLesRectifications(tx);
    return {
      rectifiees: rectificationsDuDossier(toutes, fenetre),
      dejaRangees: (await piecesDesDossiersRanges(tx, fenetre.du, arrets, toutes)).dejaRangees,
      caisseDAvant: await caisseAvant(tx, fenetre, tickets, arrets, toutesLesCorrections, toutes),
    };
  });
  // Les règlements retirés après l'arrêt de leur dossier, annulés dans celui-ci.
  // Leur facture se lit avec celles du dossier, même faite et payée bien avant
  // lui : le registre dit ce que le client redoit.
  const corrections = correctionsDuDossier(toutesLesCorrections, fenetre);
  const numerosPayes = [...entrees.flatMap(({ l }) => (l.factureEmise ? [l.factureEmise.numero] : [])), ...corrections.map((c) => c.facture)];
  const factures = await facturesDuDossier(ctx, fenetre, numerosPayes);
  const reglages = reglagesDeLEntreprise(entreprise);
  const x: Contexte = { ...reglagesLus(reglages), factures: new Map(factures.map((f) => [f.numero, f])) };
  const { compte } = x;
  const exigibilite = entreprise?.tvaExigibilite ?? "encaissements";
  const refs = numerosDesEntrees(entrees, dejaRangees);
  const composees: LignePourLeDossier[] = [];
  for (const [i, e] of entrees.entries()) composees.push(await pourLeDossier(e.l, refs[i]!, x, e.ecriture));
  const ventes = registreDesVentes(factures, fenetre);

  // Chaque règlement noté du dossier, quel que soit son moyen : c'est lui qui
  // dit qu'un client a payé, dans les trois fichiers (`reglementsEtAcomptesDuDossier`), avec les acomptes que leur facture n'a pas encore repris.
  // Sa ligne de banque déjà dans un dossier arrêté y a écrit sa part : il
  // entre alors par ce qui la couvre (`entreeDuReglement`). Rangé sans être
  // écrit sous l'ancienne règle, c'est sa ligne de ce dossier qui l'apporte, à
  // son jour et par la banque (`entreParSaLigne`).
  const laLigneDe = (id: string): LigneDuReglement => {
    const l = lignesDesPaiements.get(id);
    return ligneDuReglement(l ? { ...l, arret: arretQuiRange(arrets, l.jour, l.saisiLe) } : null, toutesLesCorrections);
  };
  const parSaLigne = entrees.flatMap(({ l }): ReglementDuDossier[] => {
    const f = l.factureEmise?.paiementId ? x.factures.get(l.factureEmise.numero) : undefined;
    const p = f?.paiements.find((q) => q.id === l.factureEmise!.paiementId);
    if (!f || !p || !entreParSaLigne(arretQuiRange(arrets, p.date, p.saisiLe), p.moyen)) return [];
    return [{ id: p.id, jour: l.jour, montant: p.montant, moyen: p.moyen, numero: p.numero, cle: "banque", facture: reglementDe(f, p.id), acompte: acompteFige(p.figees) }];
  });
  const reglements = [
    ...(await reglementsDuDossierLus(ctx, factures, fenetre)).flatMap((r) => {
      const cle = entreeDuReglement(r.moyen, laLigneDe(r.id));
      return cle === null ? [] : [{ ...r, cle }];
    }),
    ...parSaLigne,
  ];
  const versLaBanque = new Set(parSaLigne.map((r) => r.id));
  const avecLeurReglement = composees.map((c, i): LignePourLeDossier => {
    const id = entrees[i]!.l.factureEmise?.paiementId;
    return id && versLaBanque.has(id) && c.facture?.paiement ? { ...c, facture: { ...c.facture, paiement: { ...c.facture.paiement, cle: "banque" } } } : c;
  });

  const especesRendues = corrections.filter((c) => c.compte === "caisse");

  // La caisse ne passe jamais sous zéro (sa planche « Le FEC, deux cas ») :
  // un dépôt d'espèces qu'aucun paiement noté n'explique se dit AVANT de
  // ranger quoi que ce soit. Un achat en espèces, lui, n'y prend que ce
  // qu'elle a : le reste est un apport (sa décision du 21 décembre 2026).
  // Des espèces annulées n'y reprennent, elles aussi, que ce qu'elle a.
  const enEspeces = avecLeurReglement.filter((l) => l.sansLigne?.paiement === "caisse");
  const caisse = marcheAvecLesRectifications(
    caisseDAvant.solde,
    {
      recues: reglements.filter((r) => r.cle === "caisse").map((r) => ({ jour: r.jour, montant: r.montant })),
      deposees: avecLeurReglement.filter((l) => l.cle === "especesDeposees").map((l) => ({ jour: l.jour, montant: l.ttc })),
      achats: [...enEspeces.map((l) => ({ jour: l.jour, montant: l.ttc })), ...especesRendues.map((c) => ({ jour: c.jour, montant: c.montant }))],
    },
    rectifiees,
    caisseDAvant.apportsEcrits
  );
  const refusCaisse = refusDeLaCaisse(caisse.manque);
  if (refusCaisse) return { ok: false, raison: refusCaisse };
  const pourLePdf = avecLeurReglement.map((l) => {
    const i = enEspeces.indexOf(l);
    return i < 0 ? l : { ...l, sansLigne: { paiement: "caisse" as const, apport: caisse.apports[i]! } };
  });
  const annulations = corrections.map((c) => {
    const i = especesRendues.indexOf(c);
    return { ...c, apport: i < 0 ? 0 : caisse.apports[enEspeces.length + i]! };
  });

  const comptes = comptesDuDossier(compte);
  // Les lignes d'un dossier arrêté corrigées depuis : la différence de chaque compte.
  const corrigees = rectificationsEcrites(caisse.rectifiees, arrets, { compte: comptes.apport, lib: libelleDuCompte(comptes.apport, "apport") });

  const garde = gardeJusquAu(demande.au);
  const { pdf, pageDe } = await composerDossierComptable({
    entreprise: { nom: entreprise?.nom ?? "", siret: entreprise?.siret ?? null, adresse: entreprise?.adresse ?? null },
    banque: liaison ? liaison.banque || "Banque reliée" : null,
    du,
    au: demande.au,
    rangeLe: aujourdhui,
    gardeJusquAu: garde,
    lignes: pourLePdf,
    ventes,
    annulations: annulationsAuRegistre({ annulations, factures, fenetre, arrets, noms: await nomsDesReglements(ctx, annulations.map((a) => a.reglementId)), compte }),
    corrections: corrigees,
    encaisse: encaisseDuDossier(reglements, pourLePdf, annulations),
    comptes,
    exigibilite,
    franchise: x.franchise,
    enAttente,
  });
  const ecritures = ecrituresDuDossier({
    du,
    au: demande.au,
    exigibilite,
    franchise: x.franchise,
    comptes,
    ventes: ventes.periode,
    lignes: pourLePdf,
    reglements,
    corrections: annulations,
    rectifications: corrigees,
    facturesDAcompte: await piecesDesAcomptes(ctx),
  });
  const fec = texteDuFec(ecritures);
  const feuilles = feuillesDuDossier({ ventes: ventes.periode, lignes: pourLePdf, corrections: corrigees, ecritures, comptes, compteDesVentes: comptes.ventes, pageDe, compteDe: compte });
  const excel = await ecrireClasseur(feuilles, demande.maintenant);

  const { desequilibrees } = ecrituresEquilibrees(ecritures);
  const pieces: PiecesDuDossier = Object.fromEntries(entrees.map(({ l }, i) => [l.id, { ref: refs[i]!, jour: l.jour }]));
  return { ok: true, dossier: { du, au: demande.au, arreteLe, gardeJusquAu: garde, pdf, excel, feuilles, fec, enAttente, desequilibrees, reglages, pieces } };
}

/** « Arrêter et ranger » : le dossier composé comme l'aperçu l'a montré, puis rangé, et il ne change plus. */
export async function arreterLeDossier(ctx: Ctx, demande: { du: string | null; au: string; maintenant: Date }): Promise<ResultatArret> {
  const c = await composerLeDossier(ctx, demande);
  if (!c.ok) return c;
  const refus = refusDuDossierCompose(c.dossier);
  if (refus) {
    if (c.dossier.desequilibrees.length > 0) {
      logger.error("Un FEC qui ne tombe pas juste : le dossier n'est pas arrêté", { du: c.dossier.du, au: c.dossier.au, ecritures: c.dossier.desequilibrees });
    }
    return { ok: false, raison: refus };
  }
  const { du, au, arreteLe, gardeJusquAu: garde, pdf, excel, fec, reglages, pieces } = c.dossier;
  const dossier = `entreprises/${ctx.entrepriseId}/dossiers`;
  const [objetPdf, objetExcel, objetFec] = await Promise.all([
    enregistrerObjet(dossier, Buffer.from(pdf), ".pdf", "application/pdf"),
    enregistrerObjet(dossier, Buffer.from(excel), ".xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"),
    enregistrerObjet(dossier, Buffer.from(enIso885915(fec)), ".txt", "text/plain; charset=iso-8859-15"),
  ]);
  const r = await rangerDossier(ctx, {
    du,
    au,
    arreteLe,
    fichierCle: objetPdf.storageKey,
    tailleOctets: objetPdf.tailleOctets,
    empreinte: objetPdf.checksum,
    gardeJusquAu: garde,
    excelCle: objetExcel.storageKey,
    fecCle: objetFec.storageKey,
    reglages,
    pieces,
  });
  // Rangé deux fois (deux appuis rapprochés) : les fichiers du second ne servent à rien.
  if (!r.ok) await Promise.all([objetPdf, objetExcel, objetFec].map((o) => supprimerObjet(o.storageKey)));
  return r;
}

/** Le nom sous lequel le FEC d'un dossier rangé se télécharge. */
export async function nomDuFecDuDossier(ctx: Ctx, d: { du: string; au: string }): Promise<string> {
  const entreprise = await getEntreprise(ctx);
  return nomDuFec(entreprise?.siret ?? null, d.du, d.au);
}
