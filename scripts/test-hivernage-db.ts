import assert from "node:assert/strict";
import { pool } from "../src/server/db/client";
import { eq } from "drizzle-orm";
import { withEntreprise } from "../src/server/db/with-entreprise";
import { chantiers } from "../src/server/db/schema";
import { creerEntreprise, getEntreprise } from "../src/server/repositories/entreprises";
import { creerChantier, listerChantiersPourPlanning } from "../src/server/repositories/chantiers";
import { creerClient, getClient, mettreAJourClient } from "../src/server/repositories/clients";
import { ajouterLignePrix } from "../src/server/repositories/lignes-prix";
import { getOuCreerDevisBrouillon, envoyerDevis, mettreAJourEnTeteDevis } from "../src/server/repositories/devis";
import { terminerChantier, emettreFacture, getFacturePourChantier } from "../src/server/repositories/factures";
import { enregistrerContrat, envoyerContrat, repondreAuContrat } from "../src/server/repositories/contrats-entretien";
import {
  annulerHivernageFait,
  etatHivernageDuClient,
  noterHivernageFait,
  repondreSurLArrosage,
} from "../src/server/repositories/hivernage";
import { listerFichesClients } from "../src/server/repositories/fiche-client";
import { poserLeClientSurLeJour } from "../src/server/repositories/pose-d-un-client";
import { ceQueLaFicheDit, porteDeLHivernage, TRAVAUX_DE_L_HIVERNAGE } from "../src/lib/hivernage";
import { jourIso } from "../src/lib/jour";
import type { ContratSaisi } from "../src/lib/contrats-entretien";
import { SIGNATURE_ESSAI } from "./_signature-essai";
import { creerEnvoi, enregistrerReponse } from "../src/server/repositories/envois-devis";
import { poserALaPlaceDuClient } from "../src/server/repositories/pose-a-sa-place";
import { defaireLAcceptation } from "../src/server/repositories/acceptation-defaite";
import { ajouterJours, versJourIso } from "../src/lib/disponibilites";

// HIVERNER L'ARROSAGE, EN BASE et sous `atlas_app` — sa planche du
// 5 novembre 2026, « la B » (`appli/soignee/hiverner-l-arrosage.html`).
//
// **Pourquoi une suite base, en plus de la règle pure** (`test-hivernage.ts`).
// La règle dit ce que la fiche montre ; ici se prouve ce que la base LUI
// donne : la facture qui parle d'arrosage, le contrat accepté, l'hivernage posé
// au planning, et rien de tout cela chez une autre entreprise. Les suites
// navigateur traversent la RLS (`CLAUDE.md` §5) : elles ne le verraient pas.
//
// Jouée par la batterie commune du 6 novembre 2026. Le 26 décembre, sa
// demande y ajoute le devis accepté (par le lien ou sur papier), son
// acceptation défaite, et la goutte de la saison sans qu'il ait ouvert la fiche.

let echecs = 0;
async function cas(nom: string, verifier: () => Promise<void>) {
  try {
    await verifier();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${e instanceof Error ? e.message : e}`);
  }
}

async function contexte(suffixe: string) {
  const { entreprise, utilisateurId } = await creerEntreprise(
    { nom: `Jardins ${suffixe}` },
    { email: `hivernage-${suffixe}-${Date.now()}@atlas.test` }
  );
  return { utilisateurId, entrepriseId: entreprise.id };
}

type Ctx = Awaited<ReturnType<typeof contexte>>;

/** Une facture émise, par le vrai parcours : devis envoyé, chantier terminé, facture émise. */
async function factureEmise(ctx: Ctx, clientId: string, libelle: string) {
  const c = await creerChantier(ctx, { nom: libelle, clientId });
  await ajouterLignePrix(ctx, c.id, libelle, "480.00");
  const d = await getOuCreerDevisBrouillon(ctx, c.id);
  await envoyerDevis(ctx, d.id);
  await terminerChantier(ctx, c.id);
  const f = await getFacturePourChantier(ctx, c.id);
  assert.ok(f, "la facture n'a pas été préparée");
  await emettreFacture(ctx, f.facture.id);
  return f.facture;
}

// Un mardi de mars : le devis part, le client répond, bien avant la saison.
const MARDI = new Date("2026-03-03T09:00:00Z");
const PROPOSEE = versJourIso(ajouterJours(MARDI, 21));

/**
 * UN DEVIS ACCEPTÉ, par la porte d'entrée : un chantier, sa ligne, le devis
 * envoyé, son lien, puis l'accord du client sur sa page (« lien ») ou le
 * devis papier signé que le patron saisit (« papier »). Les deux chemins
 * écrivent l'accord ailleurs : la règle doit les lire tous les deux.
 */
async function devisAccepte(ctx: Ctx, clientId: string, libelle: string, maniere: "lien" | "papier" | "envoye", titre?: string) {
  const c = await creerChantier(ctx, { nom: "Le jardin", clientId });
  await ajouterLignePrix(ctx, c.id, libelle, "2400.00");
  const d = await getOuCreerDevisBrouillon(ctx, c.id);
  if (titre) await mettreAJourEnTeteDevis(ctx, d.id, { titre });
  await envoyerDevis(ctx, d.id);
  const envoi = await creerEnvoi(
    ctx,
    { chantierId: c.id, devisId: d.id, canal: "sms", datesProposees: [PROPOSEE], contenuDevis: libelle },
    MARDI
  );
  if (maniere === "lien") {
    const r = await enregistrerReponse(envoi.jeton, { decision: "accepte", signature: SIGNATURE_ESSAI, dateRetenue: PROPOSEE }, MARDI);
    assert.equal(r.succes, true, `l'accord du client a été refusé : ${JSON.stringify(r)}`);
  } else if (maniere === "papier") {
    const r = await poserALaPlaceDuClient(ctx, c.id, PROPOSEE, { maniere: "papier", demarrageAnticipe: false }, [], MARDI);
    assert.equal(r.succes, true, `l'accord papier a été refusé : ${JSON.stringify(r)}`);
  }
  return c;
}

const CONTRAT: ContratSaisi = {
  prestations: [{ libelle: "Tonte et ébarbage", famille: "Pelouse", mois: [4, 5, 6, 7, 8, 9, 10], foisParMois: 2, prixPassageHt: "45" }],
  debut: "2027-03-01",
  dureeMois: 12,
  reconduit: true,
  facturation: "passage",
  avecCompteRendu: false,
};

async function main() {
  console.log("=== Hiverner l'arrosage, en base ===");
  const a = await contexte("a");
  const b = await contexte("b");

  await cas("un client neuf : trois faits « jamais demandé », aucune question", async () => {
    const client = await creerClient(a, { nom: "M. Faucher" });
    const etat = await etatHivernageDuClient(a, client.id);
    assert.ok(etat);
    assert.deepEqual(etat.faits, { arrosageAutomatique: null, arrosageReponduLe: null, hivernageParNous: null, hiverneLe: null });
    assert.deepEqual(etat.pieces, []);
    assert.equal(etat.aUnContrat, false);
    assert.equal(ceQueLaFicheDit(etat, "2026-11-05"), null);
  });

  await cas("une facture émise qui parle d'arrosage fait poser la question, une autre non", async () => {
    const client = await creerClient(a, { nom: "Mme Garnier" });
    await factureEmise(a, client.id, "Taille de haie");
    let etat = await etatHivernageDuClient(a, client.id);
    assert.deepEqual(etat?.pieces, [], "une taille de haie ne parle pas d'arrosage");
    // Même « arrosage automatique » : une facture ne fait que poser la
    // question (sa « B » du 6 novembre) ; seul le devis accepté répond.
    await factureEmise(a, client.id, "Réparation de l'ARROSAGE automatique");
    etat = await etatHivernageDuClient(a, client.id);
    assert.equal(etat?.pieces.length, 1, "la facture qui parle d'arrosage n'a pas été lue");
    assert.equal(etat!.pieces[0].piece, "facture");
    assert.equal(ceQueLaFicheDit(etat!, etat!.pieces[0].jour)?.genre, "question-arrosage");
  });

  await cas("un contrat d'entretien ACCEPTÉ fait poser la question ; envoyé seulement, non", async () => {
    const client = await creerClient(a, { nom: "Mme Costa", civilite: "mme" });
    const r = await enregistrerContrat(a, { id: null, clientId: client.id, saisi: CONTRAT });
    assert.ok(r.ok, "le contrat n'a pas pu s'enregistrer");
    const e = await envoyerContrat(a, r.contrat.id);
    assert.ok(e.ok, "le contrat n'est pas parti");
    assert.equal((await etatHivernageDuClient(a, client.id))?.aUnContrat, false, "un contrat sans réponse ne compte pas");
    await repondreAuContrat(e.jeton, { decision: "accepte", signature: SIGNATURE_ESSAI });
    const etat = await etatHivernageDuClient(a, client.id);
    assert.equal(etat?.aUnContrat, true);
    assert.deepEqual(ceQueLaFicheDit(etat!, "2026-11-05"), { genre: "question-arrosage", pourquoi: "Il a un contrat d’entretien." });
  });

  await cas("les deux réponses s'écrivent, et la goutte suit les deux « oui »", async () => {
    const client = await creerClient(a, { nom: "M. et Mme Roux" });
    assert.equal(await repondreSurLArrosage(a, client.id, "arrosage", true), true);
    let etat = await etatHivernageDuClient(a, client.id);
    assert.deepEqual(ceQueLaFicheDit(etat!, "2026-11-05"), { genre: "question-hivernage", arrosageSu: true });
    assert.equal(await repondreSurLArrosage(a, client.id, "hivernage", true), true);
    etat = await etatHivernageDuClient(a, client.id);
    assert.equal(ceQueLaFicheDit(etat!, "2026-11-05")?.genre, "a-hiverner");
    // La liste porte la même règle que la fiche (`aHiverner`), au jour du serveur.
    const liste = await listerFichesClients(a);
    const ligne = liste.find((c) => c.id === client.id);
    assert.ok(ligne, "le client manque à la liste");
    assert.equal(typeof ligne.aHiverner, "boolean");
  });

  await cas("« C'est fait » note le jour, « Annuler » rend le jour d'avant", async () => {
    const client = await creerClient(a, { nom: "M. Lefèvre" });
    await mettreAJourClient(a, client.id, { arrosageAutomatique: true, hivernageParNous: true });
    const note = await noterHivernageFait(a, client.id, "2026-11-12");
    assert.deepEqual(note, { precedent: null });
    assert.equal((await getClient(a, client.id))?.hiverneLe, "2026-11-12");
    assert.equal(await annulerHivernageFait(a, client.id, note!.precedent), true);
    assert.equal((await getClient(a, client.id))?.hiverneLe, null);
  });

  await cas("« Le prévoir » pose un chantier marqué hivernage, avec son travail, au planning", async () => {
    const client = await creerClient(a, { nom: "Mme Aubry", adresse: "3 impasse des Saules, 49070 Beaucouzé" });
    await mettreAJourClient(a, client.id, { arrosageAutomatique: true, hivernageParNous: true });
    const chantier = await poserLeClientSurLeJour(a, { id: client.id, nom: client.nom, adresse: client.adresse }, "2026-11-12", "matin", {
      nature: "hivernage",
      travaux: [TRAVAUX_DE_L_HIVERNAGE],
    });
    const ligne = (await listerChantiersPourPlanning(a)).find((c) => c.id === chantier.id);
    assert.ok(ligne, "l'hivernage n'est pas au planning");
    assert.equal(ligne.nature, "hivernage");
    assert.equal(ligne.datePlanifiee, "2026-11-12");
    const etat = await etatHivernageDuClient(a, client.id);
    assert.deepEqual(etat?.poses, [{ chantierId: chantier.id, jour: "2026-11-12", moment: "matin" }]);
    const dit = ceQueLaFicheDit(etat!, "2026-11-05");
    assert.equal(dit?.genre === "a-hiverner" && dit.prevu?.chantierId, chantier.id);
    // **Relu sous le contexte de l'entreprise, jamais par le pool nu** : sous
    // FORCE RLS, une requête sans contexte ne voit AUCUNE ligne, sans erreur
    // (`.claude/rules/migrations.md`). La première version lisait ainsi et
    // rendait `undefined` : elle accusait le produit d'un défaut qu'elle
    // fabriquait (batterie commune du 6 novembre au soir).
    const travaux = await withEntreprise(a.utilisateurId, a.entrepriseId, async (tx) => {
      const [l] = await tx.select({ travaux: chantiers.travauxALaMain }).from(chantiers).where(eq(chantiers.id, chantier.id));
      return l?.travaux;
    });
    assert.deepEqual(travaux, [TRAVAUX_DE_L_HIVERNAGE]);
  });

  await cas("une autre entreprise ne lit ni n'écrit rien de son arrosage", async () => {
    const client = await creerClient(a, { nom: "M. Bernard" });
    await mettreAJourClient(a, client.id, { arrosageAutomatique: true, hivernageParNous: true });
    assert.equal(await etatHivernageDuClient(b, client.id), null);
    assert.equal(await repondreSurLArrosage(b, client.id, "arrosage", false), false);
    assert.equal(await noterHivernageFait(b, client.id, "2026-11-12"), null);
    assert.equal(await annulerHivernageFait(b, client.id, null), false);
    const relu = await getClient(a, client.id);
    assert.equal(relu?.arrosageAutomatique, true, "la réponse de B a touché le client de A");
    assert.equal(relu?.hiverneLe, null, "B a noté un hivernage chez A");
  });

  // ─── SA DEMANDE DU 26 DÉCEMBRE 2026 ──────────────────────────────────────
  // *« lorsque je rédige un devis avec un arrosage automatique et que ce devis
  // est accepté, qu'automatiquement tu enregistres que c'est un client qui a un
  // arrosage automatique et donc potentiellement un hivernage, et que
  // l'application me le propose d'elle-même en temps et en heure. »*

  await cas("un devis accepté qui pose un arrosage automatique : l'arrosage est su, la fiche demande l'hivernage", async () => {
    const client = await creerClient(a, { nom: "M. Perrin", telephone: "0601020304" });
    await mettreAJourClient(a, client.id, { canalCommunication: "sms" });
    await devisAccepte(a, client.id, "Fourniture et pose d'un arrosage automatique, 3 réseaux", "envoye");
    let etat = await etatHivernageDuClient(a, client.id);
    assert.equal(ceQueLaFicheDit(etat!, "2026-11-05"), null, "un devis envoyé, sans réponse, n'a rien dit");
    await devisAccepte(a, client.id, "Fourniture et pose d'un arrosage automatique, 3 réseaux", "lien");
    etat = await etatHivernageDuClient(a, client.id);
    assert.deepEqual(ceQueLaFicheDit(etat!, "2026-07-16"), { genre: "question-hivernage", arrosageSu: true }, "accepté, il ne faut plus demander s'il a un arrosage");
  });

  // La goutte de Vos clients, ce jour-là, pour ce client : ce qu'il voit dans la liste.
  const goutteLe = async (ctx: Ctx, clientId: string, le: string) =>
    (await listerFichesClients(ctx, new Date(`${le}T10:00:00Z`))).find((c) => c.id === clientId)?.aHiverner;

  await cas("en temps et en heure : dès le 1er novembre, la liste le propose, sans qu'il ait ouvert sa fiche", async () => {
    const client = await creerClient(a, { nom: "Mme Vidal", telephone: "0601020305" });
    await mettreAJourClient(a, client.id, { canalCommunication: "sms" });
    await devisAccepte(a, client.id, "Création d'un ARROSAGE AUTOMATIQUE goutte à goutte", "lien");
    assert.equal(await goutteLe(a, client.id, "2026-10-20"), false, "une goutte en octobre dirait « à hiverner » sur un réseau qui arrose");
    assert.equal(await goutteLe(a, client.id, "2026-11-03"), true, "le 3 novembre, la liste ne propose pas son hivernage");
  });

  await cas("une acceptation défaite emporte l'arrosage qu'elle disait, sans rien d'autre à défaire", async () => {
    const client = await creerClient(a, { nom: "Mme Klein", telephone: "0601020307" });
    await mettreAJourClient(a, client.id, { canalCommunication: "sms" });
    const c = await devisAccepte(a, client.id, "Arrosage automatique, pelouse arrière", "lien");
    assert.equal(ceQueLaFicheDit((await etatHivernageDuClient(a, client.id))!, "2026-11-05")?.genre, "question-hivernage");
    await defaireLAcceptation(a, c.id, "refusee");
    const etat = await etatHivernageDuClient(a, client.id);
    assert.deepEqual(etat?.pieces, [], "le devis refusé parle encore d'arrosage");
    assert.equal(ceQueLaFicheDit(etat!, "2026-11-05"), null);
  });

  await cas("un devis accepté qui dit seulement « arrosage » pose la question, il ne répond pas à sa place", async () => {
    const client = await creerClient(a, { nom: "M. Dumas", telephone: "0601020308" });
    await mettreAJourClient(a, client.id, { canalCommunication: "sms" });
    await devisAccepte(a, client.id, "Plantation de trois érables et arrosage de reprise", "lien");
    const dit = ceQueLaFicheDit((await etatHivernageDuClient(a, client.id))!, "2026-11-05");
    assert.equal(dit?.genre, "question-arrosage");
    assert.equal(dit?.genre === "question-arrosage" && dit.pourquoi, "Son devis du 3 mars parle d’arrosage.");
  });

  await cas("sa réponse se date, et son « Non » donné après le devis garde le dernier mot", async () => {
    const client = await creerClient(a, { nom: "Mme Morel", telephone: "0601020309" });
    await mettreAJourClient(a, client.id, { canalCommunication: "sms" });
    await devisAccepte(a, client.id, "Arrosage automatique, 2 réseaux", "lien");
    // Le devis est accepté le 3 mars (`MARDI`) ; sa réponse, aujourd'hui.
    assert.equal(await repondreSurLArrosage(a, client.id, "arrosage", false), true);
    let etat = await etatHivernageDuClient(a, client.id);
    assert.ok(etat?.faits.arrosageReponduLe, "sa réponse n'a pas été datée");
    assert.equal(ceQueLaFicheDit(etat!, "2026-11-05"), null, "son « Non » d'après le devis n'a pas été écouté");
    // Ses coordonnées enregistrées sans la case (il n'y a pas touché) ne
    // disent rien de son arrosage.
    const jourDeSaReponse = etat!.faits.arrosageReponduLe;
    await mettreAJourClient(a, client.id, { telephone: "0601020310" });
    etat = await etatHivernageDuClient(a, client.id);
    assert.equal(etat?.faits.arrosageAutomatique, false);
    assert.equal(etat?.faits.arrosageReponduLe, jourDeSaReponse);
    await mettreAJourClient(a, client.id, { arrosageAutomatique: true });
    assert.equal((await etatHivernageDuClient(a, client.id))?.faits.arrosageAutomatique, true);
  });

  await cas("le titre d'un devis accepté parle aussi : « Arrosage automatique » sur des lignes de matériel", async () => {
    const client = await creerClient(a, { nom: "M. Roux", telephone: "0601020312" });
    await mettreAJourClient(a, client.id, { canalCommunication: "sms" });
    await devisAccepte(a, client.id, "9 turbines et 2 électrovannes", "lien", "Arrosage automatique");
    const etat = await etatHivernageDuClient(a, client.id);
    assert.deepEqual(etat?.pieces, [{ piece: "devis", jour: "2026-03-03", dit: "arrosage-automatique" }]);
    assert.equal(ceQueLaFicheDit(etat!, "2026-07-16")?.genre, "question-hivernage");
    // Vos clients lit le titre par la même lecture, et le dit dès novembre.
    assert.equal(await goutteLe(a, client.id, "2026-11-03"), true, "la liste ne lit pas le titre que lit sa fiche");
  });

  // **Vos clients ne lit que les pièces qui RÉPONDENT** (`PIECES_QUI_REPONDENT`) :
  // une facture qui nomme le réseau pose la question sur la fiche, et ne met
  // pas de goutte. Les deux écrans disent la même chose de lui.
  await cas("une facture qui nomme l'arrosage automatique pose la question sur sa fiche, sans goutte dans la liste", async () => {
    const client = await creerClient(a, { nom: "Mme Carré", telephone: "0601020313" });
    await mettreAJourClient(a, client.id, { canalCommunication: "sms" });
    await factureEmise(a, client.id, "Remise en route de l'arrosage automatique");
    const etat = await etatHivernageDuClient(a, client.id);
    assert.equal(ceQueLaFicheDit(etat!, "2026-11-03")?.genre, "question-arrosage");
    assert.equal(await goutteLe(a, client.id, "2026-11-03"), false, "une goutte sur un client dont sa fiche ne sait pas s'il a un arrosage");
  });

  await cas("une autre entreprise ne voit pas l'arrosage que disent ses devis", async () => {
    const client = await creerClient(a, { nom: "M. Fabre", telephone: "0601020311" });
    await mettreAJourClient(a, client.id, { canalCommunication: "sms" });
    await devisAccepte(a, client.id, "Arrosage automatique du potager", "lien");
    assert.equal(await etatHivernageDuClient(b, client.id), null);
    const chezB = (await listerFichesClients(b, new Date("2026-11-03T10:00:00Z"))).find((c) => c.id === client.id);
    assert.equal(chezB, undefined, "le client de A paraît chez B");
  });

  await cas("le devis papier signé, saisi par le patron, vaut l'accord du lien", async () => {
    const client = await creerClient(a, { nom: "M. Henry", telephone: "0601020306" });
    await mettreAJourClient(a, client.id, { canalCommunication: "sms" });
    await devisAccepte(a, client.id, "Arrosage automatique du jardin de devant", "papier");
    const etat = await etatHivernageDuClient(a, client.id);
    assert.deepEqual(ceQueLaFicheDit(etat!, "2026-11-05"), { genre: "question-hivernage", arrosageSu: true });
  });

  // ─── LA PORTE DE SON HIVERNAGE, SOUS SON TÉLÉPHONE (« la B », 26 décembre 2026) ───
  // Sa demande : *« une porte plus simple, plus visible »* que « Modifier ses
  // coordonnées », puis deux cases. La ligne ouvre la question que la fiche
  // pose déjà ; ce qui se prouve ici, c'est ce que sa réponse écrit en base.

  // Son entreprise est née hors de la porte (`creerEntreprise`) : aucun métier
  // choisi, et la ligne est là. Le métier qui la retire : `test-metier-db.ts`.
  const entrepriseDeA = await getEntreprise(a);
  assert.ok(entrepriseDeA, "l'entreprise A ne se relit pas");
  const METIER_DE_A = entrepriseDeA.metier;
  assert.equal(METIER_DE_A, null, "une entreprise née hors de la porte a un métier");
  await cas("la porte, sur un client dont rien ne dit l'arrosage : « Ajouter son hivernage »", async () => {
    const client = await creerClient(a, { nom: "Mme Lucas", telephone: "0601020320" });
    const etat = await etatHivernageDuClient(a, client.id);
    assert.equal(ceQueLaFicheDit(etat!, "2026-11-05"), null, "sa fiche ne pose aucune question : c'est pour ça qu'il faut une porte");
    assert.deepEqual(porteDeLHivernage(etat!, METIER_DE_A), {
      mot: "Ajouter son hivernage",
      question: { genre: "question-hivernage", arrosageSu: false },
    });
  });

  await cas("son « Oui » par la porte note l'arrosage ET l'hivernage, datés : la saison le propose", async () => {
    const client = await creerClient(a, { nom: "M. Garnier", telephone: "0601020321" });
    assert.equal(await repondreSurLArrosage(a, client.id, "hivernage", true), true);
    const etat = await etatHivernageDuClient(a, client.id);
    assert.deepEqual(
      etat?.faits,
      { arrosageAutomatique: true, arrosageReponduLe: jourIso(new Date()), hivernageParNous: true, hiverneLe: null },
      "son « Oui » n'a noté qu'une moitié : ni goutte ni carte ne paraîtraient"
    );
    assert.equal(ceQueLaFicheDit(etat!, "2026-11-05")?.genre, "a-hiverner");
    assert.equal(await goutteLe(a, client.id, "2026-11-03"), true, "Vos clients ne le propose pas en saison");
    assert.equal(await goutteLe(a, client.id, "2026-10-20"), false);
    assert.equal(porteDeLHivernage(etat!, METIER_DE_A)?.mot, "Vous faites son hivernage");
  });

  await cas("son « Non » par la porte retire l'hivernage, garde l'arrosage, et la ligne repropose", async () => {
    const client = await creerClient(a, { nom: "Mme Picard", telephone: "0601020322" });
    await repondreSurLArrosage(a, client.id, "hivernage", true);
    assert.equal(await repondreSurLArrosage(a, client.id, "hivernage", false), true);
    const etat = await etatHivernageDuClient(a, client.id);
    assert.equal(etat?.faits.hivernageParNous, false);
    assert.equal(etat?.faits.arrosageAutomatique, true, "« Non » à l'hivernage n'a rien dit de son arrosage");
    assert.equal(ceQueLaFicheDit(etat!, "2026-11-05"), null);
    assert.equal(await goutteLe(a, client.id, "2026-11-03"), false, "une goutte sur un hivernage qu'il ne fait pas");
    assert.deepEqual(porteDeLHivernage(etat!, METIER_DE_A), {
      mot: "Ajouter son hivernage",
      question: { genre: "question-hivernage", arrosageSu: true },
    });
  });

  await cas("son « Non » sur un client dont rien ne dit l'arrosage ne note rien (la planche B) : un devis accepté plus tard le propose", async () => {
    const client = await creerClient(a, { nom: "M. Brun", telephone: "0601020323" });
    await mettreAJourClient(a, client.id, { canalCommunication: "sms" });
    const avant = (await getClient(a, client.id))?.updatedAt;
    assert.equal(await repondreSurLArrosage(a, client.id, "hivernage", false), true, "« Non » ne s'est pas rendu à sa fiche");
    let etat = await etatHivernageDuClient(a, client.id);
    assert.deepEqual(
      etat?.faits,
      { arrosageAutomatique: null, arrosageReponduLe: null, hivernageParNous: null, hiverneLe: null },
      "« Rien n'est noté », disait sa planche"
    );
    assert.deepEqual((await getClient(a, client.id))?.updatedAt, avant, "rien n'est noté, mais le client a été réécrit");
    await devisAccepte(a, client.id, "Arrosage automatique, 2 réseaux", "lien");
    etat = await etatHivernageDuClient(a, client.id);
    assert.deepEqual(ceQueLaFicheDit(etat!, "2026-11-05"), { genre: "question-hivernage", arrosageSu: true }, "le devis accepté ne le propose plus");
    assert.equal(await goutteLe(a, client.id, "2026-11-03"), true);
  });

  await cas("son « Oui » à l'hivernage d'un devis accepté tient, même l'acceptation défaite", async () => {
    const client = await creerClient(a, { nom: "Mme Leroy", telephone: "0601020324" });
    await mettreAJourClient(a, client.id, { canalCommunication: "sms" });
    const c = await devisAccepte(a, client.id, "Arrosage automatique, pelouse de devant", "lien");
    assert.equal(await repondreSurLArrosage(a, client.id, "hivernage", true), true);
    await defaireLAcceptation(a, c.id, "refusee");
    const etat = await etatHivernageDuClient(a, client.id);
    assert.deepEqual(etat?.pieces, []);
    assert.equal(
      ceQueLaFicheDit(etat!, "2026-11-05")?.genre,
      "a-hiverner",
      "son « Oui » à « Il a un arrosage automatique. Vous faites son hivernage ? » est parti avec le devis"
    );
  });

  await cas("dans ses coordonnées, cocher son hivernage sous l'arrosage que dit le devis le note aussi ; décocher l'arrosage du même geste garde le dernier mot", async () => {
    const client = await creerClient(a, { nom: "M. Royer", telephone: "0601020325" });
    await mettreAJourClient(a, client.id, { canalCommunication: "sms" });
    await devisAccepte(a, client.id, "Arrosage automatique du potager", "lien");
    // La case de l'arrosage, cochée par le devis, n'a pas été touchée : elle ne part pas.
    await mettreAJourClient(a, client.id, { hivernageParNous: true });
    let etat = await etatHivernageDuClient(a, client.id);
    assert.equal(etat?.faits.arrosageAutomatique, true, "la case de son hivernage cochée ne dit pas l'arrosage qu'elle suppose");
    assert.equal(etat?.faits.arrosageReponduLe, jourIso(new Date()));
    await mettreAJourClient(a, client.id, { hivernageParNous: false });
    etat = await etatHivernageDuClient(a, client.id);
    assert.equal(etat?.faits.hivernageParNous, false, "décocher son hivernage sous un arrosage su ne l'a pas retiré");
    assert.equal(etat?.faits.arrosageAutomatique, true);
    await mettreAJourClient(a, client.id, { arrosageAutomatique: false, hivernageParNous: true });
    etat = await etatHivernageDuClient(a, client.id);
    assert.equal(etat?.faits.arrosageAutomatique, false, "l'arrosage décoché a été recoché par l'hivernage");
    assert.equal(await goutteLe(a, client.id, "2026-11-03"), false);
  });

  await cas("une autre entreprise ne passe pas par sa porte", async () => {
    const client = await creerClient(a, { nom: "Mme Gauthier", telephone: "0601020326" });
    assert.equal(await repondreSurLArrosage(b, client.id, "hivernage", true), false, "B a répondu pour un client de A");
    const etat = await etatHivernageDuClient(a, client.id);
    assert.deepEqual(etat?.faits, { arrosageAutomatique: null, arrosageReponduLe: null, hivernageParNous: null, hiverneLe: null });
  });

  await pool.end();
  if (echecs > 0) {
    console.error(`\n❌ ${echecs} échec(s).`);
    process.exit(1);
  }
  console.log("\n✅ L'hivernage tient en base, et chez soi seulement.");
}

main().catch(async (e) => {
  console.error(e);
  await pool.end();
  process.exit(1);
});
