import { lireLeMontant, type CeQuiSeCorrige, type CorrectionDemandee } from "@/lib/corriger-une-ligne";
import { compteDeLaLigneSeule, libelleDuCompte, type CleCompta, type CompteChange } from "@/lib/categories-comptables";
import { nomDeFournisseur } from "@/lib/achat-tva";
import { cleDeLEntree, dernieresMains, type EtatEcrit } from "@/lib/rectifications";
import type { DbOrTx } from "./db/client";
import { fermerSIlNeSeRefaitPas } from "./dossier-comptable";
import { rangerLAchat, remettreLAchat, reprendreLAchat } from "./repositories/achats-tva";
import { categoriesRetenuesPar, oublierCeQueRetient, retenirLaCategorie } from "./repositories/categories-retenues";
import type { AuteurDeLaCorrection } from "./repositories/context";
import { lireDossierEnCours, tenirLeDossier, type DossierArrete, type PorteDuDossier } from "./repositories/dossiers-comptables";
import { poserLeCompte } from "./repositories/entreprises";
import { corrigeesEncoreAuChoix, lireLesLignesACorriger } from "./repositories/lignes-a-corriger";
import { lignesDuDossierRange } from "./repositories/lignes-verifiees";
import { achatDAilleurs, lireLeDossier, poserLaTvaLue, rangerLaLigne, remettreLaLigne, type LigneDuReleve } from "./repositories/pour-mon-comptable";
import { direOuSEcrivent, enRectifiant, etatsDUnDossier, lireLesRectifications } from "./repositories/rectifications";
import { poserLeVerdict } from "./repositories/verification-comptable";

/**
 * SA COMPTABLE CORRIGE UNE LIGNE D'UN DOSSIER ARRÊTÉ, sans l'importer chez elle
 * (sa demande du 23 décembre 2026 : *« elle peut cliquer sur les lignes pour
 * modifier les intitulés ou les chiffres »*), par le lien ou depuis son espace.
 *
 * Rien n'est corrigé ici : chaque geste est celui du patron, avec son nom à
 * elle (`AuteurDeLaCorrection`). Ce module tient le dossier le temps du geste,
 * relit ce que CETTE ligne permet (`ceQuiSeCorrige`), valide la ligne, et dit
 * où la correction s'écrit.
 */

type Refus = { ok: false; raison: string };
type Geste = { ok: true } | Refus;

/** Où la correction s'écrit ; `prochains` : un compte que d'autres écritures portent ; `null` : elle ne change rien. */
export type Corrigee = { ok: true; ou: "refaits" | "suivant" | "prochains" | null };

const PAS_DANS_LE_DOSSIER: Refus = { ok: false, raison: "Cette ligne n'est pas dans le dossier." };
const PAS_CORRIGEABLE: Refus = { ok: false, raison: "Cela ne se corrige pas sur cette ligne." };

type LigneTenue = { tx: DbOrTx; auteur: AuteurDeLaCorrection; dossier: DossierArrete; ligne: LigneDuReleve; etat: EtatEcrit; seCorrige: CeQuiSeCorrige };

/** `null` : la porte ne s'ouvre pas, ou plus. */
export function corrigerLaLigne(porte: PorteDuDossier, ligneId: string, c: CorrectionDemandee, maintenant: Date = new Date()): Promise<Corrigee | Refus | null> {
  return porte(async (tx, vu, auteur) => {
    // Tenu dès maintenant : ses fichiers ne sortent pas entre le geste et la réponse.
    const dossier = await tenirLeDossier(tx, vu.id);
    const ligne = (await lignesDuDossierRange(tx, dossier)).find((l) => l.id === ligneId);
    if (!ligne) return PAS_DANS_LE_DOSSIER;
    const lue = (await lireLesLignesACorriger(tx, dossier, [ligne])).lignes.get(ligne.id)!;
    const corrigees = async () => (await lireLesRectifications(tx)).length;
    const avant = await corrigees();

    const r = await corriger({ tx, auteur, dossier, ligne, etat: lue.etat, seCorrige: lue.seCorrige }, c, maintenant);
    if (!r.ok) return r;
    // Corrigée par elle, la ligne est vérifiée ; remise comme avant, elle est à revoir.
    const verdict = await poserLeVerdict(tx, dossier, ligne.id, c.quoi === "remettre" ? null : "valide", null, maintenant);
    if (!verdict.ok) return verdict;
    if ((await corrigees()) === avant) return { ok: true, ou: c.quoi === "compte" && !compteDeLaLigneSeule(lue.etat.cle) ? "prochains" : null };
    await fermerSIlNeSeRefaitPas(tx, dossier);
    return { ok: true, ou: (await tenirLeDossier(tx, dossier.id)).sortiLe === null ? "refaits" : "suivant" };
  });
}

async function corriger(x: LigneTenue, c: CorrectionDemandee, maintenant: Date): Promise<Geste> {
  if (c.quoi === "remettre") return remettreCommeAvant(x, maintenant);
  const { tx, auteur, ligne, seCorrige } = x;
  if (auteur.comptable === null) throw new Error("Le patron corrige ses lignes depuis son dossier.");
  switch (c.quoi) {
    case "montant": {
      if (!seCorrige.montant) return PAS_CORRIGEABLE;
      const lu = lireLeMontant(c, seCorrige.montant, ligne.montant);
      if (!lu.ok) return lu;
      const { total, tva } = lu.valeur;
      if (ligne.ticket) return reprendreLAchat(tx, auteur, ligne.ticket.id, { totalTtc: total ?? Number(ligne.montant), tva });
      return tva === null ? PAS_CORRIGEABLE : poserLaTvaLue(tx, auteur, ligne.id, tva.toFixed(2));
    }
    case "fournisseur":
      return seCorrige.fournisseur === null || !ligne.ticket ? PAS_CORRIGEABLE : reprendreLAchat(tx, auteur, ligne.ticket.id, { fournisseur: c.nom });
    case "categorie": {
      if (!seCorrige.categorie) return PAS_CORRIGEABLE;
      const r = await ranger(tx, auteur, ligne, c.cle);
      if (!r.ok || !c.toujours) return r;
      if (seCorrige.toujoursPour === null) return PAS_CORRIGEABLE;
      await retenirLaCategorie(tx, auteur.entrepriseId, { ligneId: ligne.id, fournisseur: seCorrige.toujoursPour, categorie: c.cle, par: auteur.comptable });
      await suivreCeQuiEstRetenu(tx, auteur, seCorrige.toujoursPour, maintenant);
      return r;
    }
    case "compte":
      return seCorrige.compte ? changerLeCompte(x, c.numero, c.intitule) : PAS_CORRIGEABLE;
  }
}

const ranger = (tx: DbOrTx, auteur: AuteurDeLaCorrection, l: LigneDuReleve, cle: CleCompta | null, retenue = false): Promise<Geste> =>
  l.origine === "banque" ? rangerLaLigne(tx, auteur, l.id, cle, retenue) : rangerLAchat(tx, auteur, l.id, cle, retenue);

/**
 * « Toujours pour Garage du Pont » vaut aussi pour le dossier en cours : ses
 * entrées que personne n'a rangées prennent ce qui est retenu, ou rien quand
 * plus rien ne l'est. Une ligne d'un dossier arrêté ne change jamais par là.
 */
async function suivreCeQuiEstRetenu(tx: DbOrTx, auteur: AuteurDeLaCorrection, fournisseur: string, maintenant: Date): Promise<void> {
  const retenue = await categoriesRetenuesPar(tx);
  const { entrees } = await lireLeDossier(tx, await lireDossierEnCours(tx, maintenant));
  for (const { l, ecriture } of entrees) {
    const nom = l.ticket?.fournisseur ?? l.contrepartie;
    const sienne = nom !== null && nomDeFournisseur(nom) === nomDeFournisseur(fournisseur);
    const aLaMain = l.categorieChoisie !== null && !l.categorieRetenue;
    const cle = retenue(nom, l.sens);
    if (!sienne || aLaMain || cle === l.categorieChoisie || achatDAilleurs(ecriture) !== null) continue;
    const range = await ranger(tx, auteur, l, cle, cle !== null);
    if (!range.ok) throw new Error(`Une entrée du dossier en cours ne se range pas : ${range.raison}`);
  }
}

/**
 * Le numéro d'une catégorie, et son intitulé : pour tout ce qui y est rangé
 * dans ce dossier, et pour les prochains. L'intitulé suit le numéro : une autre
 * catégorie qui l'emploie le prend aussi.
 */
async function changerLeCompte({ tx, auteur, dossier, etat }: LigneTenue, numero: string, intitule: string | null): Promise<Geste> {
  const change: CompteChange = { cle: etat.cle, numero, intitule: intitule ?? libelleDuCompte(numero, etat.cle) };
  const toutes = await lignesDuDossierRange(tx, dossier);
  const etats = await etatsDUnDossier(tx, dossier, toutes, await lireLesRectifications(tx));
  const touchees = toutes.filter((l) => etats.get(l.id)?.cle === change.cle || etats.get(l.id)?.compte === numero);
  const ids = (origine: LigneDuReleve["origine"]) => touchees.filter((l) => l.origine === origine).map((l) => l.id);
  return enRectifiant(tx, auteur, { mouvements: ids("banque"), achats: ids("ticket") }, () => poserLeCompte(tx, dossier.entrepriseId, change.cle, change), change);
}

/** « Remettre comme avant » : la ligne reprend ce qu'elle disait avant que sa comptable y touche, et ce qu'elle retenait s'oublie avec elle. */
async function remettreCommeAvant(x: LigneTenue, maintenant: Date): Promise<Geste> {
  const { tx, auteur, dossier, ligne } = x;
  const main = dernieresMains(await lireLesRectifications(tx)).find((m) => m.cle === cleDansLeDossier(dossier, ligne.id));
  if (!main || main.comptable === null || !main.avant || !main.apres) return { ok: false, raison: "Cette ligne n'est pas corrigée." };
  const oublie = await oublierCeQueRetient(tx, ligne.id);
  if (oublie !== null) await suivreCeQuiEstRetenu(tx, auteur, oublie, maintenant);
  const { avant, apres } = main;
  const { categorie: categorieComptable, tvaLue, ticket } = avant.saisi;
  const parLaBanque = ligne.origine === "banque";
  const change = (de: unknown, a: unknown) => JSON.stringify(de) !== JSON.stringify(a);
  const rangementChange = change([categorieComptable, tvaLue], [apres.saisi.categorie, apres.saisi.tvaLue]);
  if (ticket && ligne.ticket && (change(ticket, apres.saisi.ticket) || (!parLaBanque && rangementChange))) {
    const r = await remettreLAchat(tx, auteur, ligne.ticket.id, parLaBanque ? ticket : { ...ticket, categorieComptable });
    if (!r.ok) return r;
  }
  if (parLaBanque && rangementChange) {
    const r = await remettreLaLigne(tx, auteur, ligne.id, { categorieComptable, tvaLue });
    if (!r.ok) return r;
  }
  const remis = (await etatsDUnDossier(tx, dossier, [ligne], await lireLesRectifications(tx))).get(ligne.id)!;
  return change([avant.compte, avant.intitule], [remis.compte, remis.intitule]) ? changerLeCompte({ ...x, etat: avant }, avant.compte, avant.intitule) : { ok: true };
}

const cleDansLeDossier = (dossier: DossierArrete, id: string) => cleDeLEntree({ dossierId: dossier.id, mouvementId: id, achatId: null });

/**
 * « Écrire au dossier suivant » ou « Déjà fait dans mon logiciel » : la
 * correction d'un dossier qu'elle a déjà importé ne doit pas y entrer deux fois.
 */
export function direOuSEcritLaCorrection(porte: PorteDuDossier, entreeId: string, ailleurs: boolean): Promise<Geste | null> {
  return porte(async (tx, dossier) => {
    const choix = (await corrigeesEncoreAuChoix(tx, await lireLesRectifications(tx))).get(cleDansLeDossier(dossier, entreeId));
    if (!choix) return { ok: false, raison: "Cette correction est déjà écrite." };
    await direOuSEcrivent(tx, choix.ids, ailleurs);
    return { ok: true };
  });
}
