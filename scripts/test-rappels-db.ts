// Les deux rappels, contre la base : ce qui sort, quand, et pour qui.
//
// **CE QUE CETTE SUITE TIENT, ET QU'AUCUNE RÈGLE PURE NE PEUT DIRE :**
//
//   · **le seuil est respecté dans LES DEUX SENS.** Un rappel qui sortirait
//     trop tôt est aussi faux qu'un rappel qui ne sort jamais — et le premier
//     est pire : il crie sur un devis parti ce matin, et le patron apprend à
//     ne plus lire les cartes ;
//   · **un rappel éteint ne rappelle RIEN.** C'est tout l'objet de
//     l'interrupteur ; sans ce contrôle, il serait un ornement ;
//   · **rien ne déborde d'une entreprise sur l'autre.** Ces requêtes passent
//     par `withEntreprise` : elles doivent ne rien voir de la voisine ;
//   · **un devis EXPIRÉ n'est pas rappelé deux fois.** Il a déjà sa carte de
//     devis caduc sur l'accueil ; en ajouter une seconde ferait chercher la
//     différence entre les deux.
//
// Jouée sous `atlas_app`, comme la production — c'est ce qui rend le contrôle
// d'isolation crédible.

import assert from "node:assert/strict";
import { pool } from "../src/server/db/client";
import { nettoyerBase } from "./_test-db";
import { creerEntreprise } from "../src/server/repositories/entreprises";
import { creerChantier, getChantier, retirerChantierDeLaListe } from "../src/server/repositories/chantiers";
import { getOuCreerDevisBrouillon, envoyerDevis } from "../src/server/repositories/devis";
import { ajouterLignePrix } from "../src/server/repositories/lignes-prix";
import { creerEnvoi } from "../src/server/repositories/envois-devis";
import {
  lireReglagesRappels,
  ecrireReglagesRappels,
  rappelsEnCours,
  repousserRappelFacture,
  marquerRappelVu,
} from "../src/server/repositories/rappels";
import { RAPPELS_PAR_DEFAUT } from "../src/lib/rappels";
import { jourIso } from "../src/lib/jour";
import { terminerChantier, emettreFacture } from "../src/server/repositories/factures";
import { noterPaiement } from "../src/server/repositories/paiements-facture";
import { declarerNonPayee } from "../src/server/repositories/factures-non-payees";
import { faireUnAvoir } from "../src/server/repositories/avoirs";
import { mettreAJourEntreprise } from "../src/server/repositories/entreprises";
import { withEntreprise } from "../src/server/db/with-entreprise";
import { donnerUnAcces, listerAcces } from "../src/server/repositories/membres-entreprise";
import { chantiers, envoisDevis } from "../src/server/db/schema";
import { eq } from "drizzle-orm";

let echecs = 0;
async function essai(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}`);
    console.log(`    ${(e as Error).message}`);
  }
}

/** Le présent des essais. Figé, pour que « au bout de 7 jours » soit vérifiable. */
const MAINTENANT = new Date("2026-08-14T12:00:00Z");
const ilYA = (jours: number) => new Date(MAINTENANT.getTime() - jours * 24 * 3600 * 1000);

async function monter() {
  await nettoyerBase();
  const a = await creerEntreprise({ nom: "Chez A" }, { email: "a@essai.local", nom: "Anne" });
  const b = await creerEntreprise({ nom: "Chez B" }, { email: "b@essai.local", nom: "Bruno" });
  return {
    ctxA: { utilisateurId: a.utilisateurId, entrepriseId: a.entreprise.id },
    ctxB: { utilisateurId: b.utilisateurId, entrepriseId: b.entreprise.id },
  };
}

type Ctx = { utilisateurId: string; entrepriseId: string };

/**
 * Un devis parti il y a N jours, sans réponse.
 *
 * **L'envoi est créé PAR LE VRAI CHEMIN**, avec son instant passé en paramètre
 * — `creerEnvoi` l'accepte précisément pour ça. Fabriquer la ligne à la main
 * aurait éprouvé une forme de donnée que l'application ne produit pas.
 *
 * Seule l'expiration est ensuite ramenée, quand l'essai a besoin d'un lien
 * mort : sa durée est calculée à partir des dates proposées, qui doivent être
 * dans le futur du jour d'envoi.
 */
async function devisPartiIlYA(ctx: Ctx, nom: string, jours: number, joursAvantExpiration?: number) {
  const chantier = await creerChantier(ctx, { nom });
  const devis = await getOuCreerDevisBrouillon(ctx, chantier.id);
  const partiLe = ilYA(jours);
  // Une date de chantier proposée bien après l'envoi : c'est elle qui fixe la
  // fenêtre du client, donc l'expiration du lien.
  const dansTroisMois = jourIso(new Date(partiLe.getTime() + 90 * 24 * 3600 * 1000));
  const envoi = await creerEnvoi(
    ctx,
    {
      chantierId: chantier.id,
      devisId: devis.id,
      canal: "email",
      datesProposees: [dansTroisMois],
      contenuDevis: `devis ${nom}`,
    },
    partiLe
  );
  if (joursAvantExpiration !== undefined) {
    await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
      tx
        .update(envoisDevis)
        .set({ expireAt: new Date(partiLe.getTime() + joursAvantExpiration * 24 * 3600 * 1000) })
        .where(eq(envoisDevis.id, envoi.id))
    );
  }
  return chantier;
}

/**
 * Poser un jalon de fin de chantier.
 *
 * Aucune fonction de dépôt ne l'expose : la fin de chantier se pose depuis
 * l'écran « Terminés » et la facture depuis la sienne. Le montage écrit donc
 * directement — **mais À TRAVERS `withEntreprise`**, sans quoi la RLS refuserait
 * silencieusement l'écriture et l'essai serait vert pour une mauvaise raison.
 */
async function poserJalon(ctx: Ctx, chantierId: string, jalon: { termineAt?: Date; factureEnvoyeeAt?: Date; devisEnvoyeAt?: Date }) {
  await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx.update(chantiers).set(jalon).where(eq(chantiers.id, chantierId))
  );
}

/**
 * Un chantier ouvert il y a N jours, dont aucun devis n'est parti.
 *
 * **`createdAt` s'écrit à la main, faute de mieux.** `creerChantier` pose
 * l'instant lui-même — c'est ce qu'on veut en production — et aucun paramètre
 * ne l'ouvre. L'écriture passe donc par `withEntreprise`, sans quoi la RLS la
 * refuserait EN SILENCE et l'essai serait vert pour une mauvaise raison : le
 * chantier daterait d'aujourd'hui, donc aucun rappel, donc « rien à rappeler »
 * — la même sortie que le cas qu'on croit éprouver.
 */
async function chantierOuvertIlYA(ctx: Ctx, nom: string, jours: number) {
  const chantier = await creerChantier(ctx, { nom });
  const r = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx.update(chantiers).set({ createdAt: ilYA(jours) }).where(eq(chantiers.id, chantier.id))
  );
  if (r.rowCount !== 1) {
    throw new Error(
      "le montage n'a pas pu vieillir le chantier : sans cela l'essai serait vert " +
        "en n'éprouvant rien (voir CLAUDE.md §4, la RLS refuse en silence)"
    );
  }
  return chantier;
}

/**
 * Un chantier terminé, sa facture émise et partie il y a N jours.
 *
 * **Le chemin réel, pas une ligne fabriquée** : `terminerChantier` puis
 * `emettreFacture` sont ce que fait l'application. Seule la date d'envoi est
 * ensuite reculée — attendre trente jours n'est pas une option.
 */
async function factureEnvoyeeIlYA(ctx: Ctx, nom: string, jours: number) {
  const chantier = await creerChantier(ctx, { nom });
  // **Une facture ne naît pas d'un chantier nu** : `terminerChantier` exige un
  // devis ENVOYÉ (`FinChantierImpossibleError("devis_absent")`). Le montage
  // suit donc le vrai parcours — ligne de prix, devis, envoi — plutôt que de
  // fabriquer une facture que l'application ne produirait jamais.
  await ajouterLignePrix(ctx, chantier.id, "Main d'œuvre", "1000.00");
  const brouillon = await getOuCreerDevisBrouillon(ctx, chantier.id);
  await envoyerDevis(ctx, brouillon.id);
  const facture = await terminerChantier(ctx, chantier.id, ilYA(jours));
  await emettreFacture(ctx, facture.id, ilYA(jours));
  const partie = ilYA(jours);
  const r = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx.update(chantiers).set({ factureEnvoyeeAt: partie }).where(eq(chantiers.id, chantier.id))
  );
  if (r.rowCount !== 1) {
    throw new Error("le montage n'a pas pu dater l'envoi de la facture (la RLS refuse en silence)");
  }
  // **Le total ne se force PAS après coup.** Une facture émise est immuable —
  // un déclencheur en base le fait respecter, et c'est exactement ce qu'on veut
  // d'une pièce comptable. Il vient donc de la ligne de prix : 1 000 € HT à
  // 20 % font 1 200 € TTC, le montant que ces essais attendent.
  return { chantier, factureId: facture.id };
}

async function main() {
  console.log("=== Les rappels, contre la base ===\n");

  await essai("sans réglage, les deux rappels sont allumés", async () => {
    const { ctxA } = await monter();
    assert.deepEqual(await lireReglagesRappels(ctxA), RAPPELS_PAR_DEFAUT);
  });

  await essai("le réglage s'écrit et se relit", async () => {
    const { ctxA } = await monter();
    await ecrireReglagesRappels(ctxA, { devisSansReponseJours: 14, chantierNonFactureJours: null });
    const lu = await lireReglagesRappels(ctxA);
    assert.equal(lu.devisSansReponseJours, 14);
    assert.equal(lu.chantierNonFactureJours, null);
  });

  await essai("et il ne déborde pas sur l'entreprise voisine", async () => {
    const { ctxA, ctxB } = await monter();
    await ecrireReglagesRappels(ctxA, { devisSansReponseJours: 14, chantierNonFactureJours: null });
    assert.deepEqual(await lireReglagesRappels(ctxB), RAPPELS_PAR_DEFAUT);
  });

  console.log("");

  // ── Le seuil, dans les deux sens ────────────────────────────────────────
  await essai("un devis parti il y a 8 jours, sans réponse, est rappelé", async () => {
    const { ctxA } = await monter();
    await devisPartiIlYA(ctxA, "Abattage", 8);
    const rappels = await rappelsEnCours(ctxA, MAINTENANT);
    assert.equal(rappels.length, 1, `${rappels.length} rappel(s)`);
    assert.equal(rappels[0].genre, "devis-sans-reponse");
    assert.equal(rappels[0].chantierNom, "Abattage");
  });

  // **LE CONTRÔLE INVERSE, et il vaut le premier.** Sans lui, une requête qui
  // rappellerait TOUT passerait au vert : il suffirait de sortir toutes les
  // lignes pour que le contrôle ci-dessus soit content.
  await essai("un devis parti il y a 2 jours ne l'est PAS", async () => {
    const { ctxA } = await monter();
    await devisPartiIlYA(ctxA, "Élagage", 2);
    assert.deepEqual(await rappelsEnCours(ctxA, MAINTENANT), []);
  });

  await essai("un devis EXPIRÉ n'est pas rappelé — il a déjà sa carte de devis caduc", async () => {
    const { ctxA } = await monter();
    // Parti il y a 20 jours, valable 10 : le lien est mort depuis 10 jours.
    await devisPartiIlYA(ctxA, "Haie", 20, 10);
    assert.deepEqual(await rappelsEnCours(ctxA, MAINTENANT), []);
  });

  await essai("éteint, le rappel des devis ne rappelle plus rien", async () => {
    const { ctxA } = await monter();
    await devisPartiIlYA(ctxA, "Abattage", 30);
    await ecrireReglagesRappels(ctxA, { devisSansReponseJours: null, chantierNonFactureJours: null });
    assert.deepEqual(await rappelsEnCours(ctxA, MAINTENANT), []);
  });

  console.log("");

  await essai("un chantier terminé il y a 5 jours et non facturé est rappelé", async () => {
    const { ctxA } = await monter();
    const c = await creerChantier(ctxA, { nom: "Dessouchage" });
    await poserJalon(ctxA, c.id, { termineAt: ilYA(5) });
    const rappels = await rappelsEnCours(ctxA, MAINTENANT);
    assert.equal(rappels.length, 1, `${rappels.length} rappel(s)`);
    assert.equal(rappels[0].genre, "chantier-non-facture");
  });

  await essai("terminé ce matin, il ne l'est pas encore", async () => {
    const { ctxA } = await monter();
    const c = await creerChantier(ctxA, { nom: "Dessouchage" });
    await poserJalon(ctxA, c.id, { termineAt: ilYA(0) });
    assert.deepEqual(await rappelsEnCours(ctxA, MAINTENANT), []);
  });

  await essai("une fois la facture partie, le rappel s'éteint tout seul", async () => {
    const { ctxA } = await monter();
    const c = await creerChantier(ctxA, { nom: "Dessouchage" });
    await poserJalon(ctxA, c.id, { termineAt: ilYA(5) });
    assert.equal((await rappelsEnCours(ctxA, MAINTENANT)).length, 1);
    await poserJalon(ctxA, c.id, { factureEnvoyeeAt: ilYA(1) });
    assert.deepEqual(await rappelsEnCours(ctxA, MAINTENANT), []);
  });

  console.log("");

  // ── Le troisième : un chantier ouvert dont AUCUN devis n'est parti ──────
  //
  // Sa demande du 14 août 2026, et elle n'est couverte par aucun des deux
  // autres : « devis sans réponse » part d'un ENVOI, et un devis jamais parti
  // n'en laisse aucun.
  await essai("un chantier ouvert il y a 6 jours sans devis est rappelé", async () => {
    const { ctxA } = await monter();
    await chantierOuvertIlYA(ctxA, "Mme Félicie", 6);
    const rappels = await rappelsEnCours(ctxA, MAINTENANT);
    assert.equal(rappels.length, 1, `${rappels.length} rappel(s)`);
    assert.equal(rappels[0].genre, "chantier-sans-devis");
    assert.equal(rappels[0].chantierNom, "Mme Félicie");
  });

  // **LE CONTRÔLE INVERSE.** Sans lui, une requête qui rappellerait TOUS les
  // chantiers passerait au vert — et l'accueil se couvrirait de cartes dès le
  // premier chantier créé.
  await essai("ouvert ce matin, il ne l'est pas — le seuil est à 4 jours", async () => {
    const { ctxA } = await monter();
    await chantierOuvertIlYA(ctxA, "Tout frais", 1);
    assert.deepEqual(await rappelsEnCours(ctxA, MAINTENANT), []);
  });

  // **La règle qu'il a posée en premier, et qui est gratuite ici** : le rappel
  // s'efface tout seul quand le devis part. Rien à ranger à la main.
  await essai("dès que le devis part, le rappel disparaît de lui-même", async () => {
    const { ctxA } = await monter();
    const c = await chantierOuvertIlYA(ctxA, "Mme Félicie", 20);
    assert.equal((await rappelsEnCours(ctxA, MAINTENANT)).length, 1);
    await poserJalon(ctxA, c.id, { devisEnvoyeAt: ilYA(1) });
    assert.deepEqual(await rappelsEnCours(ctxA, MAINTENANT), []);
  });

  // **Un chantier fini sans devis ne réclame plus rien.** Un dépannage fait et
  // clos de la main à la main est justement le cas où il a eu raison de ne pas
  // faire de devis : le lui rappeler pour toujours serait le punir.
  await essai("un chantier TERMINÉ sans devis ne rappelle pas de devis", async () => {
    const { ctxA } = await monter();
    const c = await chantierOuvertIlYA(ctxA, "Dépannage", 20);
    await poserJalon(ctxA, c.id, { termineAt: ilYA(2) });
    const genres = (await rappelsEnCours(ctxA, MAINTENANT)).map((r) => r.genre);
    assert.deepEqual(genres, [], `restait : ${genres.join(", ")}`);
  });

  await essai("éteint, le rappel du devis non parti ne rappelle plus rien", async () => {
    const { ctxA } = await monter();
    await chantierOuvertIlYA(ctxA, "Mme Félicie", 20);
    await ecrireReglagesRappels(ctxA, {
      chantierSansDevisJours: null,
      devisSansReponseJours: null,
      chantierNonFactureJours: null,
    });
    assert.deepEqual(await rappelsEnCours(ctxA, MAINTENANT), []);
  });

  console.log("");

  // **L'ISOLATION.** `withEntreprise` la pose ; ce contrôle la prouve.
  await essai("aucun rappel de l'entreprise voisine ne remonte", async () => {
    const { ctxA, ctxB } = await monter();
    await devisPartiIlYA(ctxB, "Chez le voisin", 30);
    assert.deepEqual(await rappelsEnCours(ctxA, MAINTENANT), []);
    assert.equal((await rappelsEnCours(ctxB, MAINTENANT)).length, 1);
  });

  await essai("le plus ancien vient en premier — c'est celui qu'on oublie", async () => {
    const { ctxA } = await monter();
    await devisPartiIlYA(ctxA, "Récent", 8);
    await devisPartiIlYA(ctxA, "Ancien", 25);
    const rappels = await rappelsEnCours(ctxA, MAINTENANT);
    assert.deepEqual(rappels.map((r) => r.chantierNom), ["Ancien", "Récent"]);
  });

  console.log("");

  // ── Le quatrième rappel : la facture impayée ──────────────────────────────
  //
  // **Depuis l'échéance INSCRITE SUR LA FACTURE — sa décision du 7 octobre
  // 2026**, qui remplace « A plus B » (16 août). Le rappel comptait depuis le
  // délai des Réglages ; or la facture imprime sa propre échéance (celle du
  // devis, ou celle qu'il a changée à la main), et le rappel tombait alors un
  // mois trop tard ou relançait un client qui n'était pas en retard.
  await essai("avec un délai de 30 jours, rien n'est rappelé au dixième", async () => {
    const { ctxA } = await monter();
    await mettreAJourEntreprise(ctxA, { conditions: { delaiPaiementJours: 30 } });
    await factureEnvoyeeIlYA(ctxA, "Toiture", 10);
    const rappels = (await rappelsEnCours(ctxA, MAINTENANT)).filter((r) => r.genre === "facture-impayee");
    assert.deepEqual(rappels, []);
  });

  await essai("passée l'échéance, elle est rappelée avec son montant", async () => {
    const { ctxA } = await monter();
    await mettreAJourEntreprise(ctxA, { conditions: { delaiPaiementJours: 30 } });
    await factureEnvoyeeIlYA(ctxA, "Toiture", 40);
    const rappels = (await rappelsEnCours(ctxA, MAINTENANT)).filter((r) => r.genre === "facture-impayee");
    assert.equal(rappels.length, 1, `${rappels.length}`);
    assert.equal(rappels[0].facture?.resteDuCts, 120000);
    assert.equal(rappels[0].facture?.totalCts, 120000);
  });

  // Son exemple 1 : un devis « comptant » donne une facture à échéance du jour
  // même. Les Réglages à 30 jours faisaient attendre un mois de trop.
  await essai("une facture payable comptant est rappelée le lendemain, malgré 30 jours aux Réglages", async () => {
    const { ctxA } = await monter();
    await mettreAJourEntreprise(ctxA, { conditions: { delaiPaiementJours: 0 } });
    const { chantier } = await factureEnvoyeeIlYA(ctxA, "Toiture", 3);
    await mettreAJourEntreprise(ctxA, { conditions: { delaiPaiementJours: 30 } });
    const rappels = (await rappelsEnCours(ctxA, MAINTENANT)).filter((r) => r.genre === "facture-impayee");
    assert.deepEqual(rappels.map((r) => r.chantierId), [chantier.id], "la facture comptant attend le délai des Réglages");
  });

  // Son exemple 2 : 60 jours accordés au client, Réglages à 30. Le client
  // n'est pas en retard au quarantième jour.
  await essai("une facture à 60 jours n'est pas rappelée au quarantième, malgré 30 jours aux Réglages", async () => {
    const { ctxA } = await monter();
    await mettreAJourEntreprise(ctxA, { conditions: { delaiPaiementJours: 60 } });
    await factureEnvoyeeIlYA(ctxA, "Toiture", 40);
    await mettreAJourEntreprise(ctxA, { conditions: { delaiPaiementJours: 30 } });
    const rappels = (await rappelsEnCours(ctxA, MAINTENANT)).filter((r) => r.genre === "facture-impayee");
    assert.deepEqual(rappels, [], "un client à 60 jours est relancé au délai des Réglages");
  });

  // Sans délai réglé, la facture imprime l'échéance légale de 30 jours : le
  // rappel compte depuis elle, comme le client la lit.
  await essai("sans délai réglé, le rappel compte depuis l'échéance imprimée (30 jours)", async () => {
    const { ctxA } = await monter();
    await factureEnvoyeeIlYA(ctxA, "Toiture", 3);
    const rappels = (await rappelsEnCours(ctxA, MAINTENANT)).filter((r) => r.genre === "facture-impayee");
    assert.deepEqual(rappels, [], "relancé au troisième jour alors que la facture laisse 30 jours");
  });

  // **LE PREMIER PIÈGE DE SA PLANCHE.** C'est la somme des règlements qui
  // décide, jamais un état posé à la main.
  await essai("soldée, elle sort du rappel le jour même", async () => {
    const { ctxA } = await monter();
    const { factureId } = await factureEnvoyeeIlYA(ctxA, "Toiture", 40);
    await noterPaiement(ctxA, factureId, { date: "2026-08-13", montant: "1200.00", moyen: "virement" });
    const rappels = (await rappelsEnCours(ctxA, MAINTENANT)).filter((r) => r.genre === "facture-impayee");
    assert.deepEqual(rappels, []);
  });

  // **« IL NE ME PAIERA PAS » TAIT LE RAPPEL** (sa planche du 24 septembre
  // 2026) : il l'a dit, on ne le lui redit plus. La facture, elle, reste due.
  await essai("déclarée « Il ne me paiera pas », elle n'est plus rappelée", async () => {
    const { ctxA } = await monter();
    const { factureId } = await factureEnvoyeeIlYA(ctxA, "Toiture", 40);
    assert.deepEqual(await declarerNonPayee(ctxA, factureId), { ok: true });
    const rappels = (await rappelsEnCours(ctxA, MAINTENANT)).filter((r) => r.genre === "facture-impayee");
    assert.deepEqual(rappels, []);
  });

  // **Un avoir baisse ce qui est rappelé** : le rappel réclame ce qui reste
  // après lui, jamais une somme déjà annulée.
  await essai("après un avoir de 240 €, le rappel ne réclame plus que 960 €", async () => {
    const { ctxA } = await monter();
    const { factureId } = await factureEnvoyeeIlYA(ctxA, "Toiture", 40);
    const avoir = await faireUnAvoir(ctxA, factureId, { portee: null, montantTtc: "240", motif: "Geste commercial" }, MAINTENANT);
    assert.ok(avoir.ok, avoir.ok ? "" : avoir.refus);
    const [rappel] = (await rappelsEnCours(ctxA, MAINTENANT)).filter((r) => r.genre === "facture-impayee");
    assert.equal(rappel?.facture?.resteDuCts, 96000);
    assert.equal(rappel?.facture?.totalCts, 96000);
  });

  // **LE DEUXIÈME PIÈGE.** Un acompte ne solde pas : la facture reste rappelée
  // et c'est le RESTE qui s'affiche. La faire disparaître ferait oublier 720 €.
  await essai("un acompte ne solde pas : le RESTE dû est rappelé", async () => {
    const { ctxA } = await monter();
    const { factureId } = await factureEnvoyeeIlYA(ctxA, "Toiture", 40);
    await noterPaiement(ctxA, factureId, { date: "2026-08-13", montant: "480.00", moyen: "virement" });
    const rappels = (await rappelsEnCours(ctxA, MAINTENANT)).filter((r) => r.genre === "facture-impayee");
    assert.equal(rappels.length, 1, "l'acompte a fait disparaître la facture");
    assert.equal(rappels[0].facture?.resteDuCts, 72000, "le reste dû est faux");
    assert.equal(rappels[0].facture?.totalCts, 120000);
  });

  // **LE RYTHME — sa demande du 16 août.** Sans lui, la carte reviendrait
  // chaque jour jusqu'au paiement.
  await essai("« Plus tard » fait taire le rappel le temps du rythme", async () => {
    const { ctxA } = await monter();
    const { factureId } = await factureEnvoyeeIlYA(ctxA, "Toiture", 40);
    assert.equal((await rappelsEnCours(ctxA, MAINTENANT)).filter((r) => r.genre === "facture-impayee").length, 1);

    await repousserRappelFacture(ctxA, factureId, "2026-08-14");
    const lendemain = new Date("2026-08-15T12:00:00Z");
    assert.deepEqual(
      (await rappelsEnCours(ctxA, lendemain)).filter((r) => r.genre === "facture-impayee"),
      [],
      "repoussé, il parle encore le lendemain"
    );

    // Sept jours plus tard, il revient — c'est « chaque semaine », le défaut.
    const septJours = new Date("2026-08-21T12:00:00Z");
    assert.equal(
      (await rappelsEnCours(ctxA, septJours)).filter((r) => r.genre === "facture-impayee").length,
      1,
      "repoussé, il n'est jamais revenu"
    );
  });

  await essai("éteint, il ne rappelle plus rien", async () => {
    const { ctxA } = await monter();
    await factureEnvoyeeIlYA(ctxA, "Toiture", 40);
    await ecrireReglagesRappels(ctxA, { factureImpayeeJours: null });
    assert.deepEqual(
      (await rappelsEnCours(ctxA, MAINTENANT)).filter((r) => r.genre === "facture-impayee"),
      []
    );
  });

  await essai("et rien ne déborde de l'entreprise voisine", async () => {
    const { ctxA, ctxB } = await monter();
    await factureEnvoyeeIlYA(ctxB, "Chez le voisin", 40);
    assert.deepEqual(
      (await rappelsEnCours(ctxA, MAINTENANT)).filter((r) => r.genre === "facture-impayee"),
      []
    );
  });

  // ── Retiré de la liste, sans rien effacer — sa règle du 29 septembre 2026 ──
  // *« il doit pouvoir les retirer en les slidant, mais ça ne doit pas impacter
  // le lien cliquable envoyé au client »*. Retiré en sachant qu'il attendait,
  // le devis ne revient pas par un rappel.
  await essai("un devis retiré de la liste ne se rappelle plus, et rien n'est effacé", async () => {
    const { ctxA } = await monter();
    const chantier = await devisPartiIlYA(ctxA, "Haie de charmille", 10);
    assert.equal(await retirerChantierDeLaListe(ctxA, chantier.id), true);
    assert.deepEqual(
      (await rappelsEnCours(ctxA, MAINTENANT)).filter((r) => r.genre === "devis-sans-reponse"),
      []
    );
    // Lu sous `atlas_app`, par la porte des écrans : un chantier supprimé n'y
    // serait plus.
    const relu = await getChantier(ctxA, chantier.id);
    assert.ok(relu, "le chantier a été supprimé");
    assert.ok(relu.retireDeLaListeAt, "l'heure du retrait n'est pas posée");
  });

  await essai("et l'entreprise voisine ne retire pas ses chantiers", async () => {
    const { ctxA, ctxB } = await monter();
    const chantier = await devisPartiIlYA(ctxA, "Haie de charmille", 10);
    assert.equal(await retirerChantierDeLaListe(ctxB, chantier.id), false);
    assert.equal((await rappelsEnCours(ctxA, MAINTENANT)).filter((r) => r.genre === "devis-sans-reponse").length, 1);
  });

  // ───────────────────────────────────────────────────────────────────────
  // « J'AI VU » SUR UN RAPPEL — sa demande du 30 août 2026.
  //
  // *« Pour chaque notification je dois pouvoir cliquer sur vu pour les faire
  // disparaître. »* Ce que ces essais tiennent, et qu'aucune règle pure ne
  // peut dire : l'acquittement SURVIT au rechargement (il est en base), il ne
  // déborde pas d'une entreprise sur l'autre, et il ne tue pas le rappel.
  // ───────────────────────────────────────────────────────────────────────

  await essai("« J'ai vu » fait taire le rappel, et cela survit au rechargement", async () => {
    const { ctxA } = await monter();
    const chantier = await devisPartiIlYA(ctxA, "Mme Félicie", 10);
    const avant = (await rappelsEnCours(ctxA, MAINTENANT)).filter((r) => r.genre === "devis-sans-reponse");
    assert.equal(avant.length, 1, "le rappel qu'on veut acquitter n'est pas là : l'essai n'éprouve rien");

    assert.equal(await marquerRappelVu(ctxA, "devis-sans-reponse", chantier.id, MAINTENANT), true);
    assert.deepEqual(
      (await rappelsEnCours(ctxA, MAINTENANT)).filter((r) => r.genre === "devis-sans-reponse"),
      [],
      "le rappel parle encore : le geste n'a rien fait taire"
    );
  });

  // **Il se tait, il ne meurt pas.** Un rappel effacé pour toujours ferait
  // précisément ce que ces rappels existent pour éviter : perdre le chantier
  // de vue. Il revient au bout du délai réglé — sept jours par défaut.
  await essai("acquitté, il revient au bout du délai réglé si rien n'a bougé", async () => {
    const { ctxA } = await monter();
    const chantier = await devisPartiIlYA(ctxA, "Mme Félicie", 10);
    await marquerRappelVu(ctxA, "devis-sans-reponse", chantier.id, MAINTENANT);

    const sixJours = new Date(MAINTENANT.getTime() + 6 * 24 * 3600 * 1000);
    assert.equal(
      (await rappelsEnCours(ctxA, sixJours)).filter((r) => r.genre === "devis-sans-reponse").length,
      0,
      "il revient avant l'heure"
    );
    const septJours = new Date(MAINTENANT.getTime() + 7 * 24 * 3600 * 1000);
    assert.equal(
      (await rappelsEnCours(ctxA, septJours)).filter((r) => r.genre === "devis-sans-reponse").length,
      1,
      "il n'est jamais revenu : le devis dort et plus personne ne le dit"
    );
  });

  // **Le dernier geste écrase le précédent.** Deux lignes pour un même rappel
  // donneraient deux dates de réveil, et la plus ancienne le ferait revenir
  // alors qu'il vient d'être acquitté.
  await essai("acquitter deux fois ne laisse qu'une trace, la plus récente", async () => {
    const { ctxA } = await monter();
    const chantier = await devisPartiIlYA(ctxA, "Mme Félicie", 10);
    await marquerRappelVu(ctxA, "devis-sans-reponse", chantier.id, MAINTENANT);
    const cinqJours = new Date(MAINTENANT.getTime() + 5 * 24 * 3600 * 1000);
    await marquerRappelVu(ctxA, "devis-sans-reponse", chantier.id, cinqJours);

    const septJours = new Date(MAINTENANT.getTime() + 7 * 24 * 3600 * 1000);
    assert.equal(
      (await rappelsEnCours(ctxA, septJours)).filter((r) => r.genre === "devis-sans-reponse").length,
      0,
      "le second « J'ai vu » n'a pas repoussé le réveil"
    );
    const douzeJours = new Date(MAINTENANT.getTime() + 12 * 24 * 3600 * 1000);
    assert.equal(
      (await rappelsEnCours(ctxA, douzeJours)).filter((r) => r.genre === "devis-sans-reponse").length,
      1
    );
  });

  // **Chaque genre s'acquitte à part.** Un chantier peut dormir sur son devis
  // un mois, puis sur sa facture le mois suivant : ranger l'un ne doit pas
  // faire taire l'autre.
  await essai("acquitter un genre n'en fait pas taire un autre sur le même chantier", async () => {
    const { ctxA } = await monter();
    // Un devis parti sans réponse SUR un chantier terminé et non facturé :
    // les deux seuls rappels qui peuvent viser le même chantier le même jour.
    const chantier = await devisPartiIlYA(ctxA, "Le Clos", 10);
    await poserJalon(ctxA, chantier.id, { termineAt: ilYA(9) });
    const genres = (rappels: { genre: string }[]) => rappels.map((r) => r.genre).sort();
    assert.deepEqual(
      genres(await rappelsEnCours(ctxA, MAINTENANT)),
      ["chantier-non-facture", "devis-sans-reponse"],
      "le montage ne produit pas les deux rappels attendus"
    );

    await marquerRappelVu(ctxA, "devis-sans-reponse", chantier.id, MAINTENANT);
    assert.deepEqual(genres(await rappelsEnCours(ctxA, MAINTENANT)), ["chantier-non-facture"]);
  });

  // **UN DEVIS RENVOYÉ N'EST PAS ENTERRÉ PAR L'ACQUITTEMENT DE L'ANCIEN**, et
  // c'est le silence lui-même qui le garantit : un envoi parti APRÈS le
  // « J'ai vu » met le délai du rappel à devenir rappelable, donc il arrive
  // toujours après le réveil. Cet essai le montre plutôt que de le supposer.
  await essai("un devis renvoyé après le « J'ai vu » se rappelle à son tour", async () => {
    const { ctxA } = await monter();
    const chantier = await devisPartiIlYA(ctxA, "Mme Félicie", 10);
    await marquerRappelVu(ctxA, "devis-sans-reponse", chantier.id, MAINTENANT);

    // Un second envoi, parti le lendemain de l'acquittement.
    const devis = await getOuCreerDevisBrouillon(ctxA, chantier.id);
    const renvoiLe = new Date(MAINTENANT.getTime() + 1 * 24 * 3600 * 1000);
    await creerEnvoi(
      ctxA,
      {
        chantierId: chantier.id,
        devisId: devis.id,
        canal: "email",
        datesProposees: [new Date(renvoiLe.getTime() + 90 * 24 * 3600 * 1000).toISOString().slice(0, 10)],
        contenuDevis: "devis renvoyé",
      },
      renvoiLe
    );

    const cinqJours = new Date(MAINTENANT.getTime() + 5 * 24 * 3600 * 1000);
    assert.equal(
      (await rappelsEnCours(ctxA, cinqJours)).filter((r) => r.genre === "devis-sans-reponse").length,
      0,
      "le renvoi crie avant ses sept jours"
    );
    const neufJours = new Date(MAINTENANT.getTime() + 9 * 24 * 3600 * 1000);
    const revenus = (await rappelsEnCours(ctxA, neufJours)).filter((r) => r.genre === "devis-sans-reponse");
    assert.equal(revenus.length, 1, "le devis renvoyé reste muet : il dort sans que personne le dise");
    assert.equal(
      revenus[0].depuis.getTime(),
      renvoiLe.getTime(),
      "le rappel compte depuis l'ancien envoi, pas depuis le renvoi"
    );
  });

  await essai("on n'acquitte pas le rappel du voisin", async () => {
    const { ctxA, ctxB } = await monter();
    const chezB = await devisPartiIlYA(ctxB, "Chez le voisin", 10);
    assert.equal(
      await marquerRappelVu(ctxA, "devis-sans-reponse", chezB.id, MAINTENANT),
      false,
      "une entreprise a rangé le rappel d'une autre"
    );
    assert.equal(
      (await rappelsEnCours(ctxB, MAINTENANT)).filter((r) => r.genre === "devis-sans-reponse").length,
      1,
      "le rappel du voisin s'est tu"
    );
  });

  // ── Chacun ses rappels ────────────────────────────────────────────────────
  //
  // **Sa règle du 27 septembre 2026** : *« Le patron doit toujours tout
  // recevoir. Ensuite il faut filtrer pour le commercial et la facturation.
  // Chacun ne doit pas recevoir les rappels des autres. »* Le tri se fait dans
  // `rappelsEnCours`, pas dans l'écran : l'assistant lit la même fonction
  // (`lire-rappels.ts`), et un commercial ne doit pas y retrouver les factures.
  console.log("");
  await essai("chacun ne reçoit que ses rappels, le patron reçoit tout", async () => {
    const { ctxA } = await monter();
    await chantierOuvertIlYA(ctxA, "Sans devis", 6);
    await devisPartiIlYA(ctxA, "Sans réponse", 10);
    const termine = await creerChantier(ctxA, { nom: "Non facturé" });
    await poserJalon(ctxA, termine.id, { termineAt: ilYA(5) });
    await factureEnvoyeeIlYA(ctxA, "Impayée", 40);

    const membre = async (email: string, role: "commercial" | "facturation" | "salarie"): Promise<Ctx> => {
      const r = await donnerUnAcces(ctxA, {
        nom: email,
        email,
        motDePasse: "un-mot-de-passe-assez-long",
        confirmation: "un-mot-de-passe-assez-long",
        role,
      });
      assert.equal(r.ok, true, `le montage n'a pas pu créer ${email}`);
      const acces = (await listerAcces(ctxA)).find((l) => l.email === email)!;
      return { utilisateurId: acces.utilisateurId, entrepriseId: ctxA.entrepriseId };
    };
    const genres = async (ctx: Ctx) => (await rappelsEnCours(ctx, MAINTENANT)).map((r) => r.genre).sort();

    const tous = ["chantier-non-facture", "chantier-sans-devis", "devis-sans-reponse", "facture-impayee"];
    // Le contrôle inverse d'abord : sans les quatre chez le patron, les refus
    // ci-dessous seraient verts faute de matière.
    assert.deepEqual(await genres(ctxA), tous, "le patron ne reçoit pas tout");
    assert.deepEqual(
      await genres(await membre("commercial@essai.local", "commercial")),
      ["chantier-sans-devis", "devis-sans-reponse"],
      "le commercial reçoit autre chose que les devis"
    );
    assert.deepEqual(
      await genres(await membre("facturation@essai.local", "facturation")),
      ["chantier-non-facture", "facture-impayee"],
      "la facturation reçoit autre chose que les factures"
    );
    assert.deepEqual(await genres(await membre("salarie@essai.local", "salarie")), [], "un salarié reçoit des rappels");
  });

  console.log("");
  await pool.end();
  if (echecs) {
    console.log(`${echecs} ÉCHEC(S).`);
    process.exit(1);
  }
  console.log("Les rappels en base — 0 échec(s).");
}

main().catch(async (e) => {
  console.error(e);
  await pool.end();
  process.exit(1);
});
