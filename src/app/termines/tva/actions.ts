"use server";

import { estUnIdentifiant } from "@/lib/identifiant";
import { exigerFacturation } from "@/server/garde-action";
import { getCurrentCtx } from "@/server/session-ctx";
import type { Ctx } from "@/server/repositories/context";
import { achatACorriger, completerRepasAchat, corrigerAchat, creerAchatTva, dossierDesTickets, fournisseursAutoliquides, joindrePhotoAchat, noterLaFacturePayee, poserMoyenDuPaiement, supprimerAchatTva, trancherLeDouble, type AchatACorriger, type ChiffresDeLAchat } from "@/server/repositories/achats-tva";
import { cleDuDossier } from "@/lib/cle-de-stockage";
import { getEntreprise } from "@/server/repositories/entreprises";
import { enregistrerObjet } from "@/server/storage";
import { verifierLimite, LIMITES } from "@/server/rate-limit";
import { achatComplet, estNatureAchat, estTauxAutoliquidation, lireLeMoyenDeLAchat, montantSaisi, PAIEMENT_A_DIRE, PAS_ENCORE_PAYE, refusDePasEncorePaye, refusDuTicket, tauxSaisi, tvaDuTicket, type SaisieAchat } from "@/lib/achat-tva";
import { causeDeLaPanne, codeSqlDe, messageSansLesValeurs, phraseDeLaPanne } from "@/lib/panne-de-base";
import { estBancDEssai } from "@/profil-banc";
import { logger } from "@/server/logger";
import { estUnMoyenPropose, type MoyenPropose } from "@/lib/acomptes-facture";
import { lireTicket, type TicketLu } from "@/server/ai/services/lire-ticket";
import { declarerLEcriture } from "@/server/declarer-l-ecriture";
import {
  noterPaiement,
  remettrePaiement,
  retirerPaiement,
  soldera,
  type ResultatPaiement,
} from "@/server/repositories/paiements-facture";
import { preparerPhotoEntrante } from "@/server/photo-entrante";
import { preparerDocumentALire } from "@/server/document-a-lire";
import { morceauxALire } from "@/server/morceaux-a-lire";
import { dossierEnCours } from "@/server/repositories/dossiers-comptables";
import { appliquerCheckUp, ecartAvecLaLigne, relierTicket } from "@/server/repositories/pour-mon-comptable";
import { lignesImprimees } from "@/lib/ticket-imprime";

/**
 * Enregistrer un achat, et le retirer.
 *
 * **Les refus se RENDENT, ils ne se lèvent pas.** Le message d'une exception
 * levée par une action serveur n'atteint jamais l'écran du patron : Next.js le
 * remplace en production par un identifiant opaque, et son banc sert une
 * version bâtie (`AGENTS.md`). Un refus attendu — un montant illisible, un
 * fournisseur vide — revient donc en valeur de retour, avec sa phrase.
 */

export type ResultatAchat =
  | { ok: true; id: string }
  /** `ecart` : pris pour une ligne de banque, le ticket ne tombe pas sur son montant. */
  | { ok: false; raison: string; ecart?: { ligne: number; piece: number } };

/**
 * Ce que la feuille d'un achat envoie, relu par les règles de l'écran. La
 * création et la correction d'un ticket rejeté le lisent ici : deux lectures
 * finiraient par accepter deux achats différents.
 */
function lireLaFeuille(formData: FormData):
  | { ok: true; chiffres: ChiffresDeLAchat; saisie: SaisieAchat; photoCle: string | null; photoNetteCle: string | null; lignes: ReturnType<typeof lignesDuFormulaire> }
  | { ok: false; raison: string } {
  const fournisseur = String(formData.get("fournisseur") ?? "").trim();
  const dateAchat = String(formData.get("dateAchat") ?? "").trim();
  const saisie = String(formData.get("saisie") ?? "main") as SaisieAchat;
  const photoCle = String(formData.get("photoCle") ?? "").trim() || null;
  const photoNetteCle = String(formData.get("photoNetteCle") ?? "").trim() || null;
  // Les lignes lues reviennent du navigateur : relues par la MÊME règle que la
  // lecture, jamais crues telles quelles (`ticket-imprime.ts`).
  const lignes = lignesDuFormulaire(formData.get("lignes"));

  // **Un nombre négatif ne s'enregistre pas** (sa demande du 17 décembre 2026 :
  // *« Le pire : un achat de TVA s'enregistre à -50 € »*). La phrase est celle
  // que la feuille écrit déjà sous ses cases : une requête forgée l'entend aussi.
  const refusDesNombres = refusDuTicket({
    ttc: String(formData.get("totalTtc") ?? ""),
    taux: String(formData.get("tauxTva") ?? ""),
    tva: String(formData.get("tvaTicket") ?? ""),
  });
  if (refusDesNombres) return { ok: false, raison: refusDesNombres };

  const totalTtc = montantSaisi(String(formData.get("totalTtc") ?? ""));
  const tauxTva = tauxSaisi(String(formData.get("tauxTva") ?? ""));
  // La TVA ÉCRITE SUR LE TICKET. Ce qui en compte se calcule au dépôt, par la
  // règle (`recuperation`) : le navigateur ne dit jamais ce qui se déduit.
  // Vide sous un total : un ticket sans TVA (`tvaDuTicket`).
  const tvaTicket = tvaDuTicket(String(formData.get("tvaTicket") ?? ""), totalTtc);

  // **L'autoliquidation** (sa planche, validée le 30 novembre 2026) : la
  // facture arrive sans TVA, le montant est son hors taxe, la date celle du
  // paiement. Ce qui est dû se calcule au dépôt (`achatAutoliquide`).
  const tauxAuto = Number(String(formData.get("autoliquidation") ?? "").replace(",", "."));
  const autoliquidation = formData.get("autoliquidation") ? (estTauxAutoliquidation(tauxAuto) ? tauxAuto : undefined) : null;
  if (autoliquidation === undefined) return { ok: false, raison: "Ce taux ne s'applique pas à une autoliquidation." };
  if (autoliquidation !== null && !(totalTtc !== null && totalTtc > 0)) {
    return { ok: false, raison: "Il manque le montant hors taxe de la facture." };
  }

  if (!achatComplet(fournisseur, tvaTicket)) {
    return { ok: false, raison: "Il manque le fournisseur ou le montant de TVA." };
  }

  // **Un achat neuf a toujours une nature** : c'est elle qui dit ce qui se
  // récupère (sa demande du 13 octobre 2026). Seuls les achats d'avant ce jour
  // en sont dépourvus.
  const nature = String(formData.get("nature") ?? "");
  if (!estNatureAchat(nature)) {
    return { ok: false, raison: "Dites ce qu'est cet achat." };
  }
  const vehiculeBrut = String(formData.get("vehicule") ?? "");
  const repasBrut = String(formData.get("repas") ?? "");
  const vehicule = vehiculeBrut === "utilitaire" || vehiculeBrut === "voiture" ? vehiculeBrut : null;
  const repas = repasBrut === "affaires" || repasBrut === "perso" ? repasBrut : null;
  if (nature === "carburant" && !vehicule) {
    return { ok: false, raison: "Dites si c'est un utilitaire ou une voiture." };
  }
  if (nature === "repas" && !repas) {
    return { ok: false, raison: "Dites si c'est un repas d'affaires ou perso." };
  }
  // **La date de l'ACHAT, jamais celle de la saisie.** Un ticket de juillet
  // scanné en septembre appartient à juillet : le ranger au jour de la saisie
  // le ferait disparaître de la période où il compte.
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateAchat)) {
    return { ok: false, raison: "La date n'est pas lisible." };
  }
  if (saisie !== "scan" && saisie !== "main") {
    return { ok: false, raison: "Origine de saisie inconnue." };
  }
  // « Payé par » (son choix du 21 décembre 2026) : sans banque, c'est lui seul
  // qui dit au dossier comment l'achat a été payé. S'il manque, chaque action
  // le refuse : elle seule sait si une ligne de banque paie l'achat.
  const moyen = lireLeMoyenDeLAchat(formData.get("moyen"));
  if (!moyen.ok) return { ok: false, raison: moyen.raison };
  const attente = moyen.moyen === PAS_ENCORE_PAYE ? refusDePasEncorePaye({ autoliquidee: autoliquidation !== null, aUnTotal: totalTtc !== null }) : null;
  if (attente) return { ok: false, raison: attente };

  return {
    ok: true,
    saisie,
    photoCle,
    photoNetteCle,
    lignes,
    chiffres: {
      dateAchat,
      fournisseur,
      totalTtc,
      tauxTva,
      tvaTicket: tvaTicket as number,
      nature,
      vehicule,
      repas,
      avecQui: String(formData.get("avecQui") ?? ""),
      pourquoi: String(formData.get("pourquoi") ?? ""),
      justificatif: formData.get("justificatif") === "oui",
      autoliquidation,
      moyenPaiement: moyen.moyen,
    },
  };
}

/** Une photo de ticket rangée hors du dossier de CETTE entreprise (`cleDuDossier`) : voir `ajouterAchatAction`. */
const PHOTO_INCONNUE = "Cette photo de ticket n'est pas reconnue.";
function photosDuDossier(ctx: { entrepriseId: string }, ...cles: (string | null)[]): boolean {
  const dossier = dossierDesTickets(ctx.entrepriseId);
  return cles.every((c) => c === null || cleDuDossier(c, dossier));
}

export async function ajouterAchatAction(formData: FormData): Promise<ResultatAchat> {
  // La ligne de banque que ce ticket vient justifier, quand il a été pris
  // depuis le Check up (lot 5 de « Pour mon comptable »).
  const mouvementId = String(formData.get("mouvementId") ?? "").trim() || null;
  if (mouvementId && !estUnIdentifiant(mouvementId)) return { ok: false, raison: "Cette ligne n'existe pas." };
  const feuille = lireLaFeuille(formData);
  if (!feuille.ok) return feuille;
  const { photoCle, photoNetteCle, lignes, saisie, chiffres } = feuille;
  const totalTtc = chiffres.totalTtc ?? null;
  // Pris pour une ligne de banque, c'est elle qui le paie : rien à demander.
  if (!mouvementId && !chiffres.moyenPaiement) return { ok: false, raison: PAIEMENT_A_DIRE };

  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "enregistrer un achat");

  /**
   * **UNE CLÉ DE STOCKAGE NE SE CROIT PAS SUR PAROLE** — constat de l'audit
   * final, 29 août 2026.
   *
   * Le parcours est en deux temps : `rangerTicketAction` range la photo et rend
   * sa clé au navigateur, qui la reposte ici avec le formulaire. Rien ne
   * vérifiait que cette clé venait bien de cette session, ni même de cette
   * entreprise — c'était **la seule clé de stockage d'origine client** de tout
   * le dépôt.
   *
   * **Ce que ça coûtait, et ce que ça allait coûter.** Aujourd'hui, aucune route
   * ne sert la colonne `achats_tva.photo_cle` : poster la clé d'un autre ne
   * donne donc rien à lire, seulement une ligne qui ment. Mais `TODO.md` prescrit
   * noir sur blanc d'ajouter les photos de tickets à l'export « Mes données ».
   * Le jour où cette ligne sera écrite, `/api/mes-donnees` lira la clé et la
   * servira **sans aucun contrôle d'appartenance** : un artisan téléchargerait
   * « ses » données et recevrait la photo d'un autre. La fuite est armée
   * maintenant, et se déclencherait avec un correctif que le dépôt s'est
   * lui-même prescrit.
   *
   * La règle existe déjà, écrite dans `/api/phyto/image/[id]` : « on sert par
   * IDENTIFIANT, jamais par clé de stockage ». Elle n'avait pas été appliquée
   * ici. Le refaire entièrement demanderait de rendre un identifiant plutôt
   * qu'une clé ; en attendant, on vérifie que la clé a été rangée dans le
   * dossier des tickets de CETTE entreprise (`cleDuDossier`), le même que
   * celui où `rangerTicketAction` la range. La forme se recopiait ici à la
   * main, et le stockage S3 en rendait une autre : en production, chaque
   * ticket lu était refusé à l'enregistrement (16 décembre 2026).
   */
  if (!photosDuDossier(ctx, photoCle, photoNetteCle)) return { ok: false, raison: PHOTO_INCONNUE };

  // **Pris pour une ligne, un ticket d'un autre montant ne la rejoint pas sans
  // son accord** (sa remarque du 25 octobre 2026 : « je pouvais valider une
  // facture qui n'était pas du montant »). Vérifié AVANT d'enregistrer : un
  // refus après coup laisserait un achat rangé et une ligne toujours vide.
  const malgreEcart = formData.get("malgreEcart") === "oui";
  if (mouvementId && !malgreEcart) {
    const ecart = await ecartAvecLaLigne(ctx, mouvementId, totalTtc === null ? null : totalTtc.toFixed(2));
    if (ecart) return ecart;
  }

  const ligne = await creerAchatTva(ctx, { ...chiffres, photoCle, photoNetteCle, lignesImprimees: lignes, saisie });
  if (!ligne) return { ok: false, raison: "L'achat n'a pas pu être enregistré." };
  // **Pris pour une ligne, il la justifie, par le geste du patron** : le Check
  // up ne relierait que s'il tombait juste et seul, et il a montré lequel.
  if (mouvementId) {
    // L'écart, s'il y en a un, vient d'être vu et accepté juste au-dessus.
    const relie = await relierTicket(ctx, mouvementId, ligne.id, "patron", true);
    if (!relie.ok) return { ok: false, raison: `Le ticket est rangé dans Ma TVA, mais n'a pas rejoint sa ligne : ${relie.raison}` };
  }
  // **Le ticket rejoint sa ligne de banque dès qu'il arrive** (« Pour mon
  // comptable », 24 octobre 2026) : le Check up ne relie que le ticket qui
  // tombe juste et seul, et le lien se défait d'un appui. Le faire ICI, à
  // l'arrivée de la donnée, et non à l'ouverture d'un écran : deux écrans
  // diraient sinon deux comptes différents.
  await appliquerCheckUp(ctx, await dossierEnCours(ctx, new Date()));
  declarerLEcriture();
  return { ok: true, id: ligne.id };
}

/**
 * Ce que la feuille de l'achat doit savoir pour l'autoliquidation : la
 * franchise (elle la paie sans la déduire) et les fournisseurs dont la
 * dernière facture était autoliquidée (la suivante s'allume d'avance). Lu à
 * l'ouverture de la feuille : elle s'ouvre depuis Ma TVA et depuis le Check
 * up, et le lui passer par chaque parent ferait traverser cinq écrans.
 */
export async function contexteAutoliquidationAction(): Promise<{ franchise: boolean; fournisseurs: string[] }> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "enregistrer un achat");
  const [entreprise, fournisseurs] = await Promise.all([getEntreprise(ctx), fournisseursAutoliquides(ctx)]);
  return { franchise: entreprise?.regimeTva === "franchise", fournisseurs };
}

/**
 * Compléter un repas d'affaires noté sans ses preuves : il compte dès qu'elles
 * sont là (`completerRepasAchat`).
 */
export async function completerRepasAction(id: string, formData: FormData): Promise<ResultatAchat> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "compléter un repas d'affaires");
  const r = await completerRepasAchat(ctx, id, {
    avecQui: String(formData.get("avecQui") ?? ""),
    pourquoi: String(formData.get("pourquoi") ?? ""),
    justificatif: formData.get("justificatif") === "oui",
  });
  if (!r.ok) return r;
  declarerLEcriture();
  return { ok: true, id: r.ligne.id };
}

/**
 * « Payé par » dit sous un ticket déjà saisi (`poserMoyenDuPaiement`). Un seul
 * appui, pas de retour : rien à dire, c'est l'écran qui ne le montre plus.
 */
export async function direLePaiementAction(id: string, moyen: string): Promise<{ ok: true } | { ok: false; raison: string }> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "dire comment un achat a été payé");
  const lu = lireLeMoyenDeLAchat(moyen);
  if (!lu.ok) return lu;
  if (lu.moyen === null) return { ok: false, raison: "Choisissez comment il a été payé." };
  const r = await poserMoyenDuPaiement(ctx, id, lu.moyen);
  if (r.ok) declarerLEcriture();
  return r;
}

/**
 * « Je l'ai payée », sous une facture qu'il avait dite « Pas encore payé », ou
 * son paiement que son comptable a rejeté (`noterLaFacturePayee`). Sa ligne de
 * banque est peut-être déjà là, il le dit souvent après elle : le Check up la
 * relie, comme à l'arrivée d'un ticket.
 */
export async function payerLaFactureAction(id: string, moyen: string, jour: string): Promise<{ ok: true } | { ok: false; raison: string }> {
  if (!estUnIdentifiant(id)) return { ok: false, raison: "Cet achat n'existe plus." };
  if (!estUnMoyenPropose(moyen)) return { ok: false, raison: PAIEMENT_A_DIRE };
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "dire qu'une facture est payée");
  const r = await noterLaFacturePayee(ctx, id, { moyen, jour });
  if (!r.ok) return r;
  await appliquerCheckUp(ctx, await dossierEnCours(ctx, new Date()));
  declarerLEcriture();
  return r;
}

/**
 * Ce que la feuille d'un ticket rejeté rouvre, tel qu'il l'avait écrit (son
 * choix du 21 décembre 2026, « Corriger le ticket »).
 */
export async function achatACorrigerAction(id: string): Promise<{ ok: true; achat: AchatACorriger } | { ok: false; raison: string }> {
  if (!estUnIdentifiant(id)) return { ok: false, raison: "Cet achat n'existe plus." };
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "corriger un achat");
  const achat = await achatACorriger(ctx, id);
  return achat ? { ok: true, achat } : { ok: false, raison: "Cet achat n'existe plus." };
}

/**
 * Corriger un ticket rejeté par son comptable (`corrigerAchat`) : la même
 * feuille, relue par la même règle que l'ajout (`lireLaFeuille`). Sa photo ne
 * change pas ici : elle se prend par `joindrePhotoAchatAction`.
 */
export async function corrigerAchatAction(id: string, formData: FormData): Promise<{ ok: true } | { ok: false; raison: string }> {
  if (!estUnIdentifiant(id)) return { ok: false, raison: "Cet achat n'existe plus." };
  const feuille = lireLaFeuille(formData);
  if (!feuille.ok) return feuille;
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "corriger un achat");
  const r = await corrigerAchat(ctx, id, { ...feuille.chiffres, payeLe: String(formData.get("payeLe") ?? "") || null });
  if (r.ok) declarerLEcriture();
  return r;
}

/** La photo d'un ticket déjà saisi (`joindrePhotoAchat`), rangée d'abord par `rangerTicketAction`. */
export async function joindrePhotoAchatAction(id: string, photoCle: string, photoNetteCle: string | null): Promise<{ ok: true } | { ok: false; raison: string }> {
  if (!estUnIdentifiant(id)) return { ok: false, raison: "Cet achat n'existe plus." };
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "joindre la photo d'un achat");
  if (!photosDuDossier(ctx, photoCle, photoNetteCle)) return { ok: false, raison: PHOTO_INCONNUE };
  const r = await joindrePhotoAchat(ctx, id, { photoCle, photoNetteCle });
  if (r.ok) declarerLEcriture();
  return r;
}

export async function supprimerAchatAction(id: string): Promise<{ ok: true } | { ok: false; raison: string }> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "supprimer un achat");
  // Refusé : la RLS a filtré, la ligne était déjà retirée, ou un dossier
  // arrêté la porte. L'écran remet la ligne plutôt que la faire disparaître à
  // tort (`ARCHITECTURE.md` §48).
  const r = await supprimerAchatTva(ctx, id);
  if (r.ok) declarerLEcriture();
  return r;
}

/**
 * « La même » ou « Une autre », sous « En double ? » dans Ma TVA (son choix B
 * du 22 décembre 2026) et au dossier. La règle, et son refus tant que le
 * paiement n'est pas dit, sont dans `trancherLeDouble`.
 */
export async function trancherLeDoubleAction(porteurId: string, autreId: string, reponse: "la_meme" | "une_autre"): Promise<{ ok: true } | { ok: false; raison: string }> {
  if (!estUnIdentifiant(porteurId) || !estUnIdentifiant(autreId) || (reponse !== "la_meme" && reponse !== "une_autre")) {
    return { ok: false, raison: "Cet achat n'existe plus." };
  }
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "dire si un achat est en double");
  const r = await trancherLeDouble(ctx, porteurId, autreId, reponse);
  if (r.ok) declarerLEcriture();
  return r;
}

export type ResultatTicket =
  | { ok: true; cle: string; cleNette: string | null; lu: TicketLu | null; lecture: string | null }
  | { ok: false; raison: string };

/**
 * Ranger la photo d'un ticket, et rendre sa clé.
 *
 * **Elle est enregistrée AVANT que le montant soit connu**, et c'est voulu : le
 * patron photographie sur le trottoir, la station derrière lui, et remplira les
 * chiffres à l'abri. Exiger les montants d'abord, c'est le faire ressortir le
 * ticket de sa poche.
 *
 * **La photo ne dispense pas de garder le papier.** Scanner ne remplace pas
 * l'original aux yeux de l'administration, sauf procédure de numérisation
 * formelle. L'écran le dit plutôt que de le laisser supposer.
 */
export async function rangerTicketAction(formData: FormData): Promise<ResultatTicket> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "ranger un ticket de caisse");
  const rangee = await rangerLaPhoto(ctx, formData);
  if (!rangee.ok) return rangee;
  const { lue } = rangee;

  // **La photo est rangée AVANT la lecture, et le reste quoi qu'elle donne.**
  // Si le fournisseur d'IA est absent, refuse ou se trompe, le patron garde sa
  // preuve et saisit les montants : le geste n'est jamais perdu pour une panne
  // qui n'est pas la sienne.
  let lu: TicketLu | null = null;
  let lecture: string | null = null;
  try {
    const r = await lireTicket(await morceauxALire(lue));
    if (r.ok) {
      lu = r.ticket;
      lecture = r.ticket.reserve;
    } else {
      lecture = r.raison;
    }
  } catch (err) {
    // **On journalise avant de se taire.** Un défaut muet est un défaut qu'on
    // répare à l'aveugle (`AGENTS.md`) — et celui-ci se produira chez le patron,
    // pas ici.
    console.error("Lecture du ticket échouée :", err);
    lecture = "La lecture automatique n’a pas abouti. Recopiez les montants.";
  }

  return { ok: true, cle: rangee.cle, cleNette: rangee.cleNette, lu, lecture };
}

/**
 * Ranger la photo d'un ticket déjà saisi, SANS la lire : il garde ses
 * chiffres (la carte d'un ticket rejeté, « Prendre le ticket en photo »), et
 * une lecture faite pour être jetée coûterait le temps du patron et un appel
 * d'IA.
 */
export async function rangerPhotoSeuleAction(formData: FormData): Promise<{ ok: true; cle: string; cleNette: string | null } | { ok: false; raison: string }> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "ranger un ticket de caisse");
  const rangee = await rangerLaPhoto(ctx, formData);
  return rangee.ok ? { ok: true, cle: rangee.cle, cleNette: rangee.cleNette } : rangee;
}

// La garde de facturation se pose dans chaque action qui l'appelle, où le
// contrôle des rôles la lit (`test-roles-capacites-db.ts`).
async function rangerLaPhoto(ctx: Ctx, formData: FormData) {
  const limite = await verifierLimite(`televersement:${ctx.entrepriseId}`, LIMITES.televersementFichier);
  if (!limite.autorise) return { ok: false as const, raison: limite.message };

  /**
   * **Le ticket ne se range QUE nettoyé** — constat M3, resserré le 24 août.
   *
   * Un ticket photographié porte les coordonnées GPS de la station-service,
   * l'heure exacte, le modèle du téléphone. Aucune de ces trois choses n'entre
   * dans une déclaration de TVA.
   *
   * **La version d'avant rangeait le ticket même quand le nettoyage échouait**,
   * au nom du geste du patron sur le trottoir. Le geste est sauvé de toute
   * façon : le refus lui dit quoi faire, et sa photo est encore à l'écran. Ce
   * que l'ancienne version ne sauvait pas, c'était la donnée.
   */
  //
  // **Ou une facture reçue en PDF, rangée telle quelle** — sa demande du
  // 8 décembre 2026 : *« si la facture nous a été envoyée en PDF, il faut
  // pouvoir le joindre »*. Elle passe la porte des documents
  // (`document-a-lire.ts`) : une photo y est toujours nettoyée par la porte
  // des images, un PDF y est reconnu à ses octets, et refusé s'il ne s'ouvre
  // pas ou compte trop de pages.
  const prete = await preparerDocumentALire(formData.get("ticket"), "ticket de TVA");
  if (!prete.ok) return { ok: false as const, raison: prete.raison };

  // **La photo nettoyée au téléphone part À CÔTÉ de l'originale** (sa planche
  // B du 24 novembre 2026) : l'originale reste la pièce, telle que prise ; la
  // nettoyée est celle qui se lit dans le dossier. Elle passe par le même
  // nettoyage d'entrée : rien de ce que le navigateur envoie ne se croit.
  // Absente (le téléphone n'a pas trouvé le ticket avec assurance), la photo
  // part seule, comme avant. Un PDF n'en a jamais : il est déjà net.
  const nette = prete.document.nature === "photo" ? formData.get("ticketNet") : null;
  const preteNette = nette instanceof File && nette.size > 0 ? await preparerPhotoEntrante(nette, "ticket de TVA") : null;
  if (preteNette && !preteNette.ok) return { ok: false as const, raison: preteNette.raison };

  const dossier = dossierDesTickets(ctx.entrepriseId);
  const objet = await enregistrerObjet(dossier, prete.document.octets, prete.document.extension);
  const objetNet = preteNette?.ok ? await enregistrerObjet(dossier, preteNette.photo.octets, preteNette.photo.extension) : null;
  // L'IA lit la photo nettoyée quand il y en a une : le ticket seul, droit,
  // sans le genou ni l'ombre, coupé en morceaux quand il est long.
  const lue = preteNette?.ok ? { ...preteNette.photo, redressee: true } : { ...prete.document, redressee: false };
  return { ok: true as const, cle: objet.storageKey, cleNette: objetNet?.storageKey ?? null, lue };
}

// ---------------------------------------------------------------------------
// Les règlements reçus — sa demande du 14 août 2026
// ---------------------------------------------------------------------------
//
// *« Lorsque la facture part, au lieu qu'elle rentre directement dans le relevé,
// elle arrive dans un endroit en attente ; lorsque j'ai reçu le paiement, je
// retourne dessus, je clique sur valider, et boum, elle va dans le relevé. »*
//
// **Mêmes règles qu'au-dessus : les refus se RENDENT.** « Il ne reste que
// 440,00 € à recevoir » doit lui parvenir mot pour mot ; levé, ce message
// deviendrait un identifiant opaque et il croirait l'application cassée.
//
// ═══════════════════════════════════════════════════════════════════════════
// **ET UNE PANNE DE BASE EST UN REFUS COMME UN AUTRE — sa capture du
// 17 septembre 2026.**
//
// « Ce règlement n'a pas pu être enregistré. Réessayez. », sur 495,00 € qui
// restaient dus au centime près. La règle acceptait le montant ; c'est sa BASE
// qui ne répondait plus — la fiche de son espace, écrite trois minutes plus
// tôt, portait « état inconnu — la base n'a pas répondu ».
//
// Ces trois actions laissaient alors l'exception SORTIR : Next.js la remplaçait
// par un identifiant opaque, l'écran retombait sur sa phrase de dernier
// recours, et **rien n'était écrit nulle part** — ni pour lui, ni pour la
// prochaine session. Le conseil rendu était même le mauvais : réessayer sur une
// base qui ne répond pas ne donne rien.
//
// Le mécanisme existait depuis le 13 septembre (`src/lib/panne-de-base.ts`,
// né de sa panne « Une erreur · Référence : 3285538552 ») ; il n'avait jamais
// été branché ici. Ce n'est pas un `catch` qui avale (`CLAUDE.md` §4 quater) :
// la panne est journalisée entière, et ce qui sort à l'écran NOMME la base et
// le geste sûr — rallumer l'espace, qui ne touche à aucune de ses données.
// ═══════════════════════════════════════════════════════════════════════════

type Refus = { ok: false; raison: string };

async function sansPanneMuette<T>(
  geste: string,
  echec: string,
  fn: () => Promise<T | Refus>
): Promise<T | Refus> {
  try {
    return await fn();
  } catch (erreur) {
    const cause = causeDeLaPanne(erreur);
    const codeSql = codeSqlDe(erreur);
    // **La saisie ne repart jamais dans le journal** : Drizzle recopie dans son
    // message tout ce qui partait en base, et la rédaction de `logger.ts`
    // travaille sur les clés, pas à l'intérieur d'une chaîne.
    logger.error(`${geste} : la base a refusé`, {
      cause,
      codeSql,
      erreur: messageSansLesValeurs(erreur instanceof Error ? erreur.message : String(erreur)),
    });
    return { ok: false, raison: phraseDeLaPanne(cause, estBancDEssai(), codeSql, echec) };
  }
}

/** Ce que l'écran annonce quand l'écriture n'aboutit pas. Ses mots, au plus court. */
const ECHEC_NOTE = "Ce règlement n’a pas pu être enregistré";
const ECHEC_RETRAIT = "Ce règlement n’a pas pu être retiré";
const ECHEC_REMISE = "Ce règlement n’a pas pu être remis";

export async function soldeFactureAction(
  factureId: string,
  aujourdHui: string,
  moyen: MoyenPropose
): Promise<ResultatPaiement> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "solder une facture");
  const r = await sansPanneMuette("Facture soldée", ECHEC_NOTE, () => soldera(ctx, factureId, aujourdHui, moyen));
  // **Seulement quand l'argent est entré, et HORS de l'enveloppe ci-dessus.**
  // Rafraîchir après un refus ne sert à rien ; et une panne de la déclaration
  // annoncerait « non enregistré » sur un règlement qui, lui, est bien en base.
  if (r.ok) declarerLEcriture();
  return r;
}

export async function noterPaiementAction(
  factureId: string,
  date: string,
  montant: string,
  moyen: MoyenPropose
): Promise<ResultatPaiement> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "noter un paiement");
  const r = await sansPanneMuette("Règlement noté", ECHEC_NOTE, () =>
    noterPaiement(ctx, factureId, { date, montant, moyen })
  );
  if (r.ok) declarerLEcriture();
  return r;
}

/**
 * **Le retrait rend un résultat, il ne rend plus `void` — 17 septembre 2026.**
 *
 * Sans lui, un retrait qui échoue ne montrait RIEN : la ligne restait à
 * l'écran, et il réappuyait sur une croix qui ne faisait rien. C'est pire que
 * « Réessayez » — un défaut muet se cherche dans le produit, où il n'est pas.
 */
export async function retirerPaiementAction(paiementId: string): Promise<{ ok: true } | Refus> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "retirer un paiement");
  const r = await sansPanneMuette("Règlement retiré", ECHEC_RETRAIT, async () => {
    const refus = await retirerPaiement(ctx, paiementId);
    return refus ? { ok: false as const, raison: refus } : { ok: true as const };
  });
  if (r.ok) declarerLEcriture();
  return r;
}

/** « Remettre » : le règlement retiré revient, au même mois (sa planche du 26 septembre 2026). */
export async function remettrePaiementAction(reglementId: string): Promise<ResultatPaiement> {
  const ctx = await getCurrentCtx();
  await exigerFacturation(ctx, "remettre un paiement");
  const r = await sansPanneMuette("Règlement remis", ECHEC_REMISE, () => remettrePaiement(ctx, reglementId));
  if (r.ok) declarerLEcriture();
  return r;
}

/** Les lignes imprimées renvoyées par le formulaire, en JSON ; rien quand elles sont illisibles. */
function lignesDuFormulaire(valeur: FormDataEntryValue | null) {
  if (typeof valeur !== "string" || valeur === "") return null;
  try {
    return lignesImprimees(JSON.parse(valeur));
  } catch {
    // Un JSON abîmé ne se répare pas : le ticket s'enregistre avec son résumé,
    // et la pièce réécrite ne montre que lui. Le montant, lui, est intact.
    return null;
  }
}
