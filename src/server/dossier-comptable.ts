import { arretQuiRange, factureQuiNommeLAcompte, gardeJusquAu, refusDArret, refusDExercice, refusDuDossierCompose, type FenetreDuDossier } from "@/lib/pour-mon-comptable";
import { libelleDuCompte, type CleCompta } from "@/lib/categories-comptables";
import type { FormeDuDossier } from "@/lib/acces-comptable";
import { fichiersDuDossierArrete } from "@/lib/zip-du-dossier";
import { encaisseDuDossier, facturesDAcompteDuDossier, phraseDeLaMethode, piecesDesAcomptes, refusDeLaCaisse, registreDesVentes, acompteFige, reglementDe, type LigneComptable, type ReglementDuDossier } from "@/lib/dossier-du-comptable";
import { correctionsDuDossier, entreParSaLigne, entreeDuReglement, ligneDuReglement, type LigneDuReglement } from "@/lib/ecritures-correctives";
import { cleDeLEntree, corrigeesDans, corrigeesQuiLeRefont, marcheAvecLesRectifications, rectificationsDuDossier, rectificationsEcrites, type PiecesDuDossier, type ReglagesDuDossier } from "@/lib/rectifications";
import { annulationsAuRegistre } from "@/lib/annulations-au-registre";
import { ecrituresDuDossier, ecrituresEquilibrees, enIso885915, memesEcritures, texteDuFec } from "@/lib/fec-import";
import { feuillesDuDossier } from "@/lib/excel-du-dossier";
import { ecrireClasseur, type Feuille } from "@/lib/xlsx";
import { jourIso } from "@/lib/jour";
import { regimeDeCeQuiEstFacture } from "@/lib/exigibilite-tva";
import type { DbOrTx } from "./db/client";
import { withEntreprise } from "./db/with-entreprise";
import { logger } from "./logger";
import { enregistrerObjet, lireObjet, supprimerObjet } from "./storage";
import type { Ctx } from "./repositories/context";
import { lireLEntreprise } from "./repositories/entreprises";
import { lireLesCorrections, lireLesNomsDesReglements } from "./repositories/ecritures-correctives";
import { lireLesFacturesDAcompte } from "./repositories/factures-d-acompte";
import { lireLaLiaison, reglementsRemis } from "./repositories/banque";
import { ligneAJustifier, lireLeDossier, pieceDeLaLigne, type LigneDuReleve } from "./repositories/pour-mon-comptable";
import { caisseAvant, comptesDuDossier, ligneComptable, numerosDesEntrees, piecesDesDossiersRanges, reglagesDeLEntreprise, reglagesLus, type Contexte } from "./repositories/lignes-comptables";
import { lireLesRectifications } from "./repositories/rectifications";
import {
  instantDeLaBase,
  lireDossierEnCours,
  lireFenetreDuDossier,
  lireLeDossierArrete,
  lireLesDossiersArretes,
  noterLaSortie,
  parLePatron,
  rangerDossier,
  rangerLaVersionRefaite,
  tenirLeDossier,
  dossiersPasEncoreSortis,
  type DossierArrete,
  type FichiersRanges,
  type PorteDuDossier,
} from "./repositories/dossiers-comptables";
import { lireFacturesDuDossier, lireReglementsDuDossier } from "./repositories/ventes-du-dossier";
import { composerDossierComptable, type Fichier, type LignePourLeDossier, type PieceDeLaLigne } from "./pdf/dossier-comptable-pdf";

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
async function avecSaPiece({ l, ligne }: LigneLue): Promise<LignePourLeDossier> {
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
              ? { genre: "acompte", devis: l.acompteRecu.devis, piece: l.acompteRecu.piece, facture: l.acompteRecu.facture }
              : null;
  return { ...ligne, piece, ticketPerdu: l.justification === "ticket_perdu", motif: l.justification === "motif" ? l.motif : null, ecart: l.ecart };
}

// ─── Ce qu'un dossier écrit ──────────────────────────────────────────────────

/** Une entrée du dossier, et la ligne qu'elle y écrit. */
type LigneLue = { l: LigneDuReleve; ligne: LigneComptable };

/** `arrete` : un dossier arrêté qui se refait avec ses corrections ; `null` : le dossier en cours. */
/**
 * L'entreprise du dossier. **Sans elle, aucun dossier ne se compose** : son
 * régime de TVA, son exercice, son nom et son SIRET y sont écrits. Une
 * entreprise que son propre contexte ne lit pas est une panne, jamais un
 * régime « aux encaissements » deviné (trouvé par la revue du lot de la
 * méthode des taux, le même défaut que `exigibiliteDe`).
 */
async function lEntrepriseDuDossier(tx: DbOrTx, id: string) {
  const e = await lireLEntreprise(tx, id);
  if (!e) throw new Error(`L'entreprise ${id} est introuvable : son dossier ne se compose pas.`);
  return e;
}

type ALire = { entreprise: Awaited<ReturnType<typeof lEntrepriseDuDossier>>; fenetre: FenetreDuDossier & { jusqua: Date }; arrete: DossierArrete | null };

/**
 * TOUT CE QU'UN DOSSIER ÉCRIT, lu dans une seule transaction dont l'entreprise
 * est DÉJÀ posée : ses lignes, ses ventes, sa caisse, ses corrections, son FEC.
 * Il ne manque que les photos et les PDF de ses pièces, qui se lisent hors
 * d'elle (`mettreEnFichiers`).
 *
 * **Une seule lecture pour le dossier en cours et pour un dossier arrêté qui se
 * refait** : l'arrêté prend ses réglages, ses numéros de pièce et l'instant de
 * son arrêt dans ce qu'il a gardé (migration 0258), et une entrée corrigée le
 * compte que sa correction lui donne.
 */
async function lireLeContenu(tx: DbOrTx, { entreprise, fenetre, arrete }: ALire) {
  const { du, au } = fenetre;
  // **Chaque achat entre par sa pièce, la banque ne fait que le payer** (sa
  // règle du 20 décembre 2026) : un ticket sans sa ligne dans ce dossier y
  // entre seul, et la ligne d'un ticket dit ce qu'elle en écrit.
  const { entrees: toutes, tickets, arrets } = await lireLeDossier(tx, fenetre);
  // Une ligne qui attend sa pièce n'entre dans aucun des trois fichiers :
  // l'aperçu montre le dossier tel qu'il est, et dit combien attendent (sa
  // planche du 4 décembre 2026). C'est l'arrêt qui refuse, pas la composition.
  // Celle d'un dossier arrêté y reste : son argent est passé, et attend au
  // compte d'attente ce qu'il paie.
  const entrees = arrete ? toutes : toutes.filter((e) => !ligneAJustifier(e.l));
  const enAttente = toutes.length - entrees.length;
  const dAvant = arrets.filter((a) => a.au < du);

  const liaison = await lireLaLiaison(tx);
  const lignesDesPaiements = await reglementsRemis(tx);
  const toutesLesCorrections = await lireLesCorrections(tx);
  // Ce que les dossiers d'avant ont écrit, tel qu'ils l'ont écrit : leurs
  // numéros de pièce, leur caisse, et leurs lignes corrigées depuis.
  const traces = await lireLesRectifications(tx);
  const rectifiees = rectificationsDuDossier(traces, fenetre);
  const caisseDAvant = await caisseAvant(tx, fenetre, tickets, arrets, toutesLesCorrections, traces);
  // Les règlements retirés après l'arrêt de leur dossier, annulés dans celui-ci.
  // Leur facture se lit avec celles du dossier, même faite et payée bien avant
  // lui : le registre dit ce que le client redoit.
  const corrections = correctionsDuDossier(toutesLesCorrections, fenetre);
  const numerosPayes = [...entrees.flatMap(({ l }) => (l.factureEmise ? [l.factureEmise.numero] : [])), ...corrections.map((c) => c.facture)];
  const factures = await lireFacturesDuDossier(tx, fenetre, numerosPayes);

  const reglages = arrete?.reglages ?? reglagesDeLEntreprise(entreprise);
  const lus = reglagesLus(reglages);
  const dites = arrete ? corrigeesDans(arrete.id, traces) : [];
  const intitules = { ...lus.intitules, ...Object.fromEntries(dites.flatMap(({ apres }) => (apres ? [[apres.compte, apres.intitule]] : []))) };
  const x: Contexte = { ...lus, intitules, factures: new Map(factures.map((f) => [f.numero, f])) };
  const { compte } = x;
  const ceQuElleDit = new Map(dites.map((r) => [r.cle, r.apres]));
  const pourElle = (l: LigneDuReleve): Contexte => {
    const dit = arrete ? ceQuElleDit.get(cleDeLEntree({ dossierId: arrete.id, mouvementId: l.id, achatId: null })) : null;
    return dit ? { ...x, compte: (c: CleCompta) => (c === dit.cle ? dit.compte : compte(c)) } : x;
  };
  const pieces: PiecesDuDossier = arrete?.pieces ?? {};
  const refs: (string | undefined)[] = arrete ? entrees.map(({ l }) => pieces[l.id]?.ref) : numerosDesEntrees(entrees, (await piecesDesDossiersRanges(tx, du, arrets, traces)).dejaRangees);
  // Une entrée que l'arrêté n'a jamais numérotée n'y était pas : il ne se refait pas.
  if (refs.includes(undefined)) return { ok: false as const, raison: "Une entrée n'a pas de numéro de pièce." };
  const lignes = entrees.map(({ l, ecriture }, i): LigneLue => ({ l, ligne: ligneComptable(l, refs[i]!, pourElle(l), ecriture, ligneAJustifier(l)) }));
  const ventes = registreDesVentes(factures, fenetre);
  // Un arrêté qui se refait ne connaît que celles faites avant son arrêt : ses
  // écritures ne changent pas de pièce, et ses lignes gardent leur nom.
  const facturesDAcompte = (await lireLesFacturesDAcompte(tx)).filter((f) => factureQuiNommeLAcompte(f, fenetre.jusqua) !== null);
  const acomptes = piecesDesAcomptes(facturesDAcompte);

  // Chaque règlement noté du dossier, quel que soit son moyen : c'est lui qui
  // dit qu'un client a payé, dans les trois fichiers (`reglementsEtAcomptesDuDossier`), avec les acomptes que leur facture n'a pas encore repris.
  // Sa ligne de banque déjà dans un dossier arrêté y a écrit sa part : il
  // entre alors par ce qui la couvre (`entreeDuReglement`). Rangé sans être
  // écrit sous l'ancienne règle, c'est sa ligne de ce dossier qui l'apporte, à
  // son jour et par la banque (`entreParSaLigne`).
  const laLigneDe = (id: string): LigneDuReglement => {
    const l = lignesDesPaiements.get(id);
    return ligneDuReglement(l ? { ...l, arret: arretQuiRange(dAvant, l.jour, l.saisiLe) } : null, toutesLesCorrections);
  };
  const parSaLigne = entrees.flatMap(({ l }): ReglementDuDossier[] => {
    const f = l.factureEmise?.paiementId ? x.factures.get(l.factureEmise.numero) : undefined;
    const p = f?.paiements.find((q) => q.id === l.factureEmise!.paiementId);
    if (!f || !p || !entreParSaLigne(arretQuiRange(dAvant, p.date, p.saisiLe), p.moyen)) return [];
    return [{ id: p.id, jour: l.jour, montant: p.montant, moyen: p.moyen, numero: p.numero, cle: "banque", facture: reglementDe(f, p.id), acompte: acompteFige(p.figees) }];
  });
  const reglements = [
    ...(await lireReglementsDuDossier(tx, factures, fenetre)).flatMap((r) => {
      const cle = entreeDuReglement(r.moyen, laLigneDe(r.id));
      return cle === null ? [] : [{ ...r, cle }];
    }),
    ...parSaLigne,
  ];
  const versLaBanque = new Set(parSaLigne.map((r) => r.id));
  const avecLeurReglement = lignes.map(({ l, ligne }): LigneLue => {
    const id = l.factureEmise?.paiementId;
    return id && versLaBanque.has(id) && ligne.facture?.paiement ? { l, ligne: { ...ligne, facture: { ...ligne.facture, paiement: { ...ligne.facture.paiement, cle: "banque" } } } } : { l, ligne };
  });

  const especesRendues = corrections.filter((c) => c.compte === "caisse");

  // La caisse ne passe jamais sous zéro (sa planche « Le FEC, deux cas ») :
  // un dépôt d'espèces qu'aucun paiement noté n'explique se dit AVANT de
  // ranger quoi que ce soit. Un achat en espèces, lui, n'y prend que ce
  // qu'elle a : le reste est un apport (sa décision du 21 décembre 2026).
  // Des espèces annulées n'y reprennent, elles aussi, que ce qu'elle a.
  const enEspeces = avecLeurReglement.filter(({ ligne }) => ligne.sansLigne?.paiement === "caisse");
  const caisse = marcheAvecLesRectifications(
    caisseDAvant.solde,
    {
      recues: reglements.filter((r) => r.cle === "caisse").map((r) => ({ jour: r.jour, montant: r.montant })),
      deposees: avecLeurReglement.filter(({ ligne }) => ligne.cle === "especesDeposees").map(({ ligne }) => ({ jour: ligne.jour, montant: ligne.ttc })),
      achats: [...enEspeces.map(({ ligne }) => ({ jour: ligne.jour, montant: ligne.ttc })), ...especesRendues.map((c) => ({ jour: c.jour, montant: c.montant }))],
    },
    rectifiees,
    caisseDAvant.apportsEcrits
  );
  const refusCaisse = refusDeLaCaisse(caisse.manque);
  if (refusCaisse) return { ok: false as const, raison: refusCaisse };
  const ecrites = avecLeurReglement.map((lue): LigneLue => {
    const i = enEspeces.indexOf(lue);
    return i < 0 ? lue : { ...lue, ligne: { ...lue.ligne, sansLigne: { paiement: "caisse", apport: caisse.apports[i]! } } };
  });
  const annulations = corrections.map((c) => {
    const i = especesRendues.indexOf(c);
    return { ...c, apport: i < 0 ? 0 : caisse.apports[enEspeces.length + i]! };
  });

  const comptes = comptesDuDossier(compte);
  // Les lignes d'un dossier arrêté corrigées depuis : la différence de chaque compte.
  const corrigees = rectificationsEcrites(caisse.rectifiees, arrets, { compte: comptes.apport, lib: libelleDuCompte(comptes.apport, "apport", intitules) });
  // Son réglage, tel qu'écrit : `regimeDeCeQuiEstFacture` le lit facture par facture.
  const exigibilite = entreprise.tvaExigibilite;
  const facturesDAcompteDuRegistre = facturesDAcompteDuDossier(facturesDAcompte, fenetre);
  const phraseDesTaux = phraseDeLaMethode({ exigibilite, vousFacturez: entreprise.ceQueVousFacturez, franchise: x.franchise, reglements, facturesDAcompte: facturesDAcompteDuRegistre });
  const ecritures = ecrituresDuDossier(
    {
      du,
      au,
      exigibilite,
      franchise: x.franchise,
      comptes,
      ventes: ventes.periode,
      lignes: ecrites.map((e) => e.ligne),
      reglements,
      corrections: annulations,
      rectifications: corrigees,
      facturesDAcompte: acomptes,
    },
    intitules
  );
  const contenu = {
    du,
    au,
    arreteLe: fenetre.jusqua,
    entreprise: { nom: entreprise.nom, siret: entreprise.siret, adresse: entreprise.adresse },
    banque: liaison ? liaison.banque || "Banque reliée" : null,
    gardeJusquAu: arrete?.gardeJusquAu ?? gardeJusquAu(au),
    lignes: ecrites,
    ventes,
    facturesDAcompte: facturesDAcompteDuRegistre,
    piecesDesAcomptes: acomptes,
    annulations: annulationsAuRegistre({ annulations, factures, fenetre, arrets, noms: await lireLesNomsDesReglements(tx, annulations.map((a) => a.reglementId)), compte }),
    corrections: corrigees,
    encaisse: encaisseDuDossier(reglements, ecrites.map((e) => e.ligne), annulations),
    comptes,
    exigibilite,
    regime: regimeDeCeQuiEstFacture(entreprise.ceQueVousFacturez, exigibilite),
    phraseDesTaux,
    franchise: x.franchise,
    enAttente,
    ecritures,
    fec: texteDuFec(ecritures),
    desequilibrees: ecrituresEquilibrees(ecritures).desequilibrees,
    reglages,
    pieces: Object.fromEntries(ecrites.map(({ l, ligne }) => [l.id, { ref: ligne.ref, jour: l.jour }])) as PiecesDuDossier,
  };
  return { ok: true as const, contenu };
}

type ContenuDuDossier = Extract<Awaited<ReturnType<typeof lireLeContenu>>, { ok: true }>["contenu"];

/** Le PDF et l'Excel d'un contenu, ses photos et ses factures posées dans le PDF ; son FEC est déjà écrit. */
async function mettreEnFichiers(c: ContenuDuDossier): Promise<{ pdf: Uint8Array; excel: Uint8Array; feuilles: Feuille[]; fec: string }> {
  const lignes: LignePourLeDossier[] = [];
  for (const e of c.lignes) lignes.push(await avecSaPiece(e));
  const { ecritures, comptes, ventes, corrections, facturesDAcompte, piecesDesAcomptes: acomptes } = c;
  const { pdf, pageDe } = await composerDossierComptable({ ...c, lignes, rangeLe: jourIso(c.arreteLe) });
  const feuilles = feuillesDuDossier({ ventes: ventes.periode, facturesDAcompte, piecesDesAcomptes: acomptes, lignes, corrections, ecritures, comptes, compteDesVentes: comptes.ventes, pageDe });
  return { pdf, excel: await ecrireClasseur(feuilles, c.arreteLe), feuilles, fec: c.fec };
}

// ─── Le dossier en cours : le voir, puis l'arrêter ───────────────────────────

/** Ce que le dossier en cours écrirait, arrêté à ce jour ; refusé pour les mêmes raisons à l'aperçu et à l'arrêt. */
async function lireLeDossierDuJour(ctx: Ctx, demande: { du: string | null; au: string; maintenant: Date }): Promise<{ ok: true; contenu: ContenuDuDossier } | { ok: false; raison: string }> {
  const lire = async (tx: DbOrTx) => {
    for (const d of await lireLesDossiersArretes(tx)) await fermerSIlNeSeRefaitPas(tx, d);
    // L'instant de l'arrêt se prend AVANT toute lecture du dossier : ce qui est
    // saisi pendant qu'il se compose va au suivant (`dansLeDossier`).
    const arreteLe = await instantDeLaBase(tx);
    const enCours = await lireDossierEnCours(tx, demande.maintenant);
    const entreprise = await lEntrepriseDuDossier(tx, ctx.entrepriseId);
    // Le début ne se choisit qu'au PREMIER dossier ; ensuite, c'est le lendemain
    // du précédent, et rien d'autre : deux dossiers ne couvrent jamais un même jour.
    const du = enCours.premier && demande.du ? demande.du : enCours.du;
    const refus =
      refusDArret({ du, au: demande.au, aujourdhui: jourIso(demande.maintenant) }) ??
      refusDExercice({ du, au: demande.au, moisFin: entreprise.moisFinExercice });
    if (refus) return { ok: false as const, raison: refus };
    return lireLeContenu(tx, { entreprise, fenetre: { du, au: demande.au, debut: enCours.debut, apres: enCours.apres, jusqua: arreteLe }, arrete: null });
  };
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, lire, { pourNoterUneSortie: true });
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
 * restent hors des fichiers, et `enAttente` les compte), mais l'arrêt.
 *
 * Rien n'est rangé. Un seul geste s'écrit : le dossier d'avant, que ses
 * corrections ne peuvent plus refaire, se ferme (`fermerSIlNeSeRefaitPas`), et
 * l'aperçu les montre déjà dans celui-ci.
 */
export async function composerLeDossier(ctx: Ctx, demande: { du: string | null; au: string; maintenant: Date }): Promise<ResultatComposition> {
  const lu = await lireLeDossierDuJour(ctx, demande);
  if (!lu.ok) return lu;
  const { du, au, arreteLe, gardeJusquAu: garde, enAttente, desequilibrees, reglages, pieces } = lu.contenu;
  return { ok: true, dossier: { du, au, arreteLe, gardeJusquAu: garde, enAttente, desequilibrees, reglages, pieces, ...(await mettreEnFichiers(lu.contenu)) } };
}

/** Pose les trois fichiers dans le stockage de l'entreprise, et rend ce que la base en garde. */
async function deposer(entrepriseId: string, f: { pdf: Uint8Array; excel: Uint8Array; fec: string }): Promise<FichiersRanges> {
  const dossier = `entreprises/${entrepriseId}/dossiers`;
  const [pdf, excel, fec] = await Promise.all([
    enregistrerObjet(dossier, Buffer.from(f.pdf), ".pdf", "application/pdf"),
    enregistrerObjet(dossier, Buffer.from(f.excel), ".xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"),
    enregistrerObjet(dossier, Buffer.from(enIso885915(f.fec)), ".txt", "text/plain; charset=iso-8859-15"),
  ]);
  return { fichierCle: pdf.storageKey, tailleOctets: pdf.tailleOctets, empreinte: pdf.checksum, excelCle: excel.storageKey, fecCle: fec.storageKey };
}

const retirer = (f: FichiersRanges) => Promise.all([f.fichierCle, f.excelCle, f.fecCle].map(supprimerObjet));

/** « Arrêter et ranger » : le dossier composé comme l'aperçu l'a montré, puis rangé. */
export async function arreterLeDossier(ctx: Ctx, demande: { du: string | null; au: string; maintenant: Date }): Promise<ResultatArret> {
  const refusDe = (d: { enAttente: number; desequilibrees: string[]; du: string; au: string }) => {
    if (d.desequilibrees.length > 0) logger.error("Un FEC qui ne tombe pas juste : le dossier n'est pas arrêté", { du: d.du, au: d.au, ecritures: d.desequilibrees });
    return refusDuDossierCompose(d);
  };
  const lu = await lireLeDossierDuJour(ctx, demande);
  if (!lu.ok) return lu;
  const refus = refusDe(lu.contenu);
  if (refus) return { ok: false, raison: refus };
  // Celui d'avant se ferme d'abord : ce que sa comptable y a corrigé y entre
  // maintenant, ou s'écrit dans celui-ci.
  await sortirLesDossiers(ctx);
  const c = await composerLeDossier(ctx, demande);
  if (!c.ok) return c;
  const refuse = refusDe(c.dossier);
  if (refuse) return { ok: false, raison: refuse };
  const { du, au, arreteLe, gardeJusquAu: garde, reglages, pieces } = c.dossier;
  const fichiers = await deposer(ctx.entrepriseId, c.dossier);
  const r = await rangerDossier(ctx, { du, au, arreteLe, gardeJusquAu: garde, reglages, pieces, ...fichiers });
  // Rangé deux fois (deux appuis rapprochés) : les fichiers du second ne servent à rien.
  if (!r.ok) await retirer(fichiers);
  return r;
}

// ─── Les fichiers d'un dossier arrêté sortent ────────────────────────────────

/** Un dossier arrêté relu avec ses corrections : aucune n'y change rien, il se refait, ou ses fichiers restent. */
type Refonte = { genre: "rien" } | { genre: "refait"; contenu: ContenuDuDossier } | { genre: "refuse" };

/**
 * Ce qu'un dossier arrêté écrit avec ses corrections.
 *
 * **Rien d'autre que ses corrections ne doit y avoir bougé** : il se relit dans
 * les données d'aujourd'hui, et un règlement retiré depuis, par exemple, n'y
 * est plus alors que le dossier suivant l'annule. Son FEC refait se compare
 * donc à l'ancien, pièce par pièce (`memesEcritures`) ; s'il s'en écarte, ses
 * fichiers restent, et ses corrections s'écrivent au dossier suivant.
 */
async function lireAvecSesCorrections(tx: DbOrTx, dossier: DossierArrete): Promise<Refonte> {
  const corrigees = corrigeesQuiLeRefont(dossier.id, await lireLesRectifications(tx));
  if (corrigees.length === 0) return { genre: "rien" };
  const refuser = (raison: string): Refonte => {
    logger.warn("Un dossier arrêté ne se refait pas : ses corrections s'écrivent au suivant", { entrepriseId: dossier.entrepriseId, du: dossier.du, au: dossier.au, raison });
    return { genre: "refuse" };
  };
  if (!dossier.reglages || !dossier.pieces || !dossier.fecCle) return refuser("Il n'a pas gardé ses réglages.");
  const fenetre = { ...(await lireFenetreDuDossier(tx, dossier)), jusqua: dossier.arreteLe };
  const lu = await lireLeContenu(tx, { entreprise: await lEntrepriseDuDossier(tx, dossier.entrepriseId), fenetre, arrete: dossier });
  if (!lu.ok) return refuser(lu.raison);
  if (lu.contenu.desequilibrees.length > 0) return refuser("Il ne tombe pas juste.");
  const { caisse, apport } = lu.contenu.comptes;
  const ancien = (await lireObjet(dossier.fecCle)).toString("latin1");
  if (!memesEcritures(ancien, lu.contenu.fec, { sauf: new Set(corrigees.map((r) => r.ref)), poche: [caisse, apport] })) return refuser("Il ne dit plus la même chose hors de ses corrections.");
  return { genre: "refait", contenu: lu.contenu };
}

/**
 * Un dossier arrêté encore chez lui, mais que ses corrections ne peuvent plus
 * refaire, se ferme dès qu'on le sait : elles s'écrivent dans celui en cours,
 * et l'aperçu le montre avant l'arrêt.
 */
export async function fermerSIlNeSeRefaitPas(tx: DbOrTx, dossier: DossierArrete): Promise<void> {
  if (dossier.sortiLe === null && (await lireAvecSesCorrections(tx, dossier)).genre === "refuse") await noterLaSortie(tx, dossier.id);
}

/**
 * **QUELQU'UN EMPORTE CE DOSSIER** : un fichier téléchargé, le .zip, une
 * attestation qui cite son empreinte, l'arrêt du suivant, Mes données. Toutes
 * les sorties passent ici, et la première décide pour toujours (migration
 * 0259) : corrigé avant elle, le dossier part avec ses corrections ; après
 * elle, ses fichiers ne bougent plus, et une correction s'écrit au suivant
 * (`estDansLArrete`). Personne n'en a donc jamais deux versions.
 *
 * Les photos se lisent hors de la transaction : cinquante d'entre elles ne
 * tiennent pas une connexion à la base. Deux sorties au même instant ne
 * rangent qu'une version : la seconde trouve le dossier déjà sorti.
 */
export async function sortirLeDossier(porte: PorteDuDossier): Promise<void> {
  const aRefaire = await porte(async (tx, vu) => {
    const dossier = await tenirLeDossier(tx, vu.id);
    if (dossier.sortiLe !== null) return null;
    const composeLe = await instantDeLaBase(tx);
    const refonte = await lireAvecSesCorrections(tx, dossier);
    if (refonte.genre === "refait") return { contenu: refonte.contenu, composeLe, entrepriseId: dossier.entrepriseId };
    await noterLaSortie(tx, dossier.id);
    return null;
  });
  if (!aRefaire) return;
  const fichiers = await deposer(aRefaire.entrepriseId, await mettreEnFichiers(aRefaire.contenu));
  const range = await porte(async (tx, vu) => {
    if ((await tenirLeDossier(tx, vu.id)).sortiLe !== null) return false;
    await rangerLaVersionRefaite(tx, vu, { ...fichiers, composeLe: aRefaire.composeLe });
    await noterLaSortie(tx, vu.id);
    return true;
  });
  if (!range) await retirer(fichiers);
}

/** Tous ses dossiers arrêtés encore chez lui sortent : le suivant s'arrête, ou il emporte Mes données. */
export async function sortirLesDossiers(ctx: Ctx): Promise<void> {
  for (const id of await dossiersPasEncoreSortis(ctx)) await sortirLeDossier(parLePatron(ctx, id));
}

type FichierDuDossier = { contenu: Uint8Array; nom: string };

/** Un fichier d'un dossier arrêté, que le patron emporte ; `null` : pas à lui, ou rangé avant que ce fichier existe. */
export async function emporterLeDossier(ctx: Ctx, id: string, forme: FormeDuDossier): Promise<FichierDuDossier | null> {
  await sortirLeDossier(parLePatron(ctx, id));
  const choix = await parLePatron(ctx, id)(async (tx, d) => fichiersDuDossierArrete(d, (await lEntrepriseDuDossier(tx, ctx.entrepriseId)).siret)[forme]);
  return choix?.cle ? { contenu: new Uint8Array(await lireObjet(choix.cle)), nom: choix.nom } : null;
}

/**
 * Le PDF d'un dossier arrêté, peint dans la visionneuse : rien ne descend dans
 * son téléphone, le dossier n'est donc pas sorti. Avec une correction en
 * attente, il se compose tel qu'il sortira, et rien ne se range.
 */
export async function regarderLeDossier(ctx: Ctx, id: string): Promise<FichierDuDossier | null> {
  const lu = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const dossier = await lireLeDossierArrete(tx, id);
    if (!dossier) return null;
    const { cle, nom } = fichiersDuDossierArrete(dossier, null).pdf;
    return { cle, nom, refonte: dossier.sortiLe === null ? await lireAvecSesCorrections(tx, dossier) : null };
  });
  if (!lu?.cle) return null;
  return { nom: lu.nom, contenu: lu.refonte?.genre === "refait" ? (await mettreEnFichiers(lu.refonte.contenu)).pdf : new Uint8Array(await lireObjet(lu.cle)) };
}
