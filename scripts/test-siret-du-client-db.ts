import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import { PDFDocument } from "pdf-lib";
import { pool } from "../src/server/db/client";
import { withEntreprise } from "../src/server/db/with-entreprise";
import { factures, facturesDAcompte } from "../src/server/db/schema";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as clientsRepo from "../src/server/repositories/clients";
import { effacerClient } from "../src/server/repositories/donnees-client";
import * as devisRepo from "../src/server/repositories/devis";
import * as prixRepo from "../src/server/repositories/lignes-prix";
import {
  ajouterLigneDeFacture,
  creerFactureSansDevis,
  terminerChantier,
  emettreFacture,
  genererPdfFacturePourApercu,
  getFacturePourChantier,
  majLigneDeFacture,
  manquesDeLaFactureAEmettre,
} from "../src/server/repositories/factures";
import { faireLaFactureDAcompte, pdfDeLaFactureDAcompte } from "../src/server/repositories/factures-d-acompte";
import { avoirsDeLaFacture, faireUnAvoir, pdfDeLAvoir } from "../src/server/repositories/avoirs";
import { acomptesDuChantier, reglementsRecus } from "../src/server/repositories/paiements-facture";
import { lireObjet } from "../src/server/storage";
import { enregistrerSesCoordonneesAction, type SesCoordonnees } from "../src/app/clients/[id]/coordonnees/actions";
import { creerChantierAction, garderSurSaFicheAction } from "../src/app/chantiers/nouveau/actions";
import { reprendreChantierAction } from "../src/app/chantiers/[id]/coordonnees/actions";
import { CIVILITES, type CiviliteClient } from "../src/lib/civilite";
import { nettoyerBase } from "./_test-db";
// pdf.js : il lit aussi les polices embarquées de la Factur-X, où le lecteur
// des pièces verrouillées ne voit que des numéros de glyphes.
import { texteDuPdf } from "./_simulation-du-dossier";
import { mettreEnRegle } from "./_entreprise-en-regle";
import { joints } from "./_juger-facture-x";
import { acompteNote, devisParti } from "./_facture-d-acompte";

// ═══════════════════════════════════════════════════════════════════════════
// LE SIRET D'UN CLIENT, EN BASE, DANS CHAQUE SITUATION — 27 décembre 2026
// ═══════════════════════════════════════════════════════════════════════════
//
// Sa règle : *« Un client particulier n'a pas de siret seulement une
// entreprise »*. Une mairie en a un aussi, que Chorus Pro demande ; une
// entreprise établie à l'étranger n'en a pas (sa réponse A).
//
// Chaque situation part de la porte de l'écran (la fiche, la création du
// chantier) et va jusqu'à ce qui sort chez le client : le devis, la facture,
// leur papier, la Factur-X, la facture d'acompte, l'avoir. Tout tourne sous
// `atlas_app` : une écriture que la RLS refuserait ne rendrait rien.

let passed = 0;
let failed = 0;
async function test(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`✅ ${nom}`);
    passed++;
  } catch (err) {
    console.error(`❌ ${nom}`);
    console.error(`   ${err instanceof Error ? err.message : err}`);
    failed++;
  }
}

type Ctx = { utilisateurId: string; entrepriseId: string };

/** Son SIRET, tel que la fiche l'écrit (`siretLu`), et ses chiffres. */
const SIRET = "987 654 321 00014";
const CHIFFRES = "98765432100014";
const SIREN_DANS_LE_XML = '<ram:ID schemeID="0002">987654321</ram:ID>';

/**
 * Le papier porte-t-il ce SIRET ? Les chiffres seuls : la mise en page coupe
 * les espaces. pdf.js refuse un `Buffer` (ce que rend le stockage) : une copie
 * en `Uint8Array`.
 */
const porteLeSiret = async (octets: Uint8Array) => (await texteDuPdf(new Uint8Array(octets))).replace(/\s+/g, "").includes(CHIFFRES);

async function contexte(suffixe: string): Promise<Ctx> {
  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise(
    { nom: "Jardins de l'Erdre" },
    { email: `siret-client-${suffixe}-${Date.now()}@t.test` }
  );
  const ctx = { utilisateurId, entrepriseId: entreprise.id };
  await mettreEnRegle(ctx);
  // Un code postal lisible : sans lui, la Factur-X se refuse et rien ne se mesure.
  await entreprisesRepo.mettreAJourEntreprise(ctx, { adresse: "10 rue des Artisans 44000 Nantes" });
  // Les portes de l'écran lisent la session : la sienne.
  process.env.AUTH_TEST_UTILISATEUR_ID = utilisateurId;
  return ctx;
}

/**
 * Sa fiche enregistrée PAR SON ÉCRAN : tout ce qu'elle montre, renvoyé, avec
 * ce qu'il vient de changer. Les cases cachées repartent avec ce qu'il y
 * avait tapé, comme le formulaire les garde.
 */
async function parLaFiche(ctx: Ctx, clientId: string, change: Partial<SesCoordonnees>) {
  const c = await clientsRepo.getClient(ctx, clientId);
  assert.ok(c, "la fiche ne se relit pas");
  const r = await enregistrerSesCoordonneesAction(clientId, {
    nom: c.nom,
    civilite: (c.civilite as CiviliteClient | null) ?? null,
    telephone: c.telephone ?? "",
    email: c.email ?? "",
    adresse: c.adresse ?? "",
    siret: c.siret ?? "",
    numeroTva: c.numeroTva ?? "",
    codeService: c.codeService ?? "",
    aLEtranger: c.aLEtranger,
    arrosageAutomatique: c.arrosageAutomatique,
    hivernageParNous: c.hivernageParNous,
    ...change,
  });
  assert.deepEqual(r, { ok: true }, `la fiche ne s'enregistre pas : ${JSON.stringify(r)}`);
}

/** Un client tapé comme à l'écran : son nom, sa civilité, son adresse, puis son SIRET sous « Entreprise ». */
async function client(ctx: Ctx, nom: string, civilite: CiviliteClient | null) {
  const fiche = await clientsRepo.creerClient(ctx, { nom });
  await parLaFiche(ctx, fiche.id, { civilite: "entreprise", siret: SIRET, adresse: "18 avenue de la Gare, 33000 Bordeaux" });
  if (civilite !== "entreprise") await parLaFiche(ctx, fiche.id, { civilite });
  return fiche.id;
}

async function chantierDe(ctx: Ctx, clientId: string) {
  const chantier = await chantiersRepo.creerChantier(ctx, { nom: "Taille des haies", adresseChantier: "8 rue des Lilas, 44000 Nantes", clientId });
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Taille des haies", "1000.00", { quantite: "1", prixUnitaire: "1000.00", unite: "forfait", tauxTva: "20.00" });
  return chantier.id;
}

/** Le devis en brouillon, recalé sur la fiche comme à chaque ouverture, et son papier. */
async function devisDu(ctx: Ctx, chantierId: string) {
  const d = await devisRepo.getOuCreerDevisBrouillon(ctx, chantierId);
  return { siret: d.clientSiret, papier: await porteLeSiret(await devisRepo.genererPdfPourApercu(ctx, d.id)) };
}

/** La facture sans devis d'une ligne, sur son propre chantier : un chantier qui a un devis la refuse. */
async function factureDu(ctx: Ctx, clientId: string) {
  const chantier = await chantiersRepo.creerChantier(ctx, { nom: "Entretien du parc", adresseChantier: "8 rue des Lilas, 44000 Nantes", clientId });
  const f = await creerFactureSansDevis(ctx, chantier.id, new Date("2026-12-20T09:00:00Z"));
  const a = await ajouterLigneDeFacture(ctx, f.id, "20.00");
  assert.ok(a.ok);
  await majLigneDeFacture(ctx, f.id, a.ligne.id, { libelle: "Taille des haies", prixUnitaire: "1000" });
  return { chantierId: chantier.id, factureId: f.id };
}

/** La facture en brouillon relue comme son écran la relit (`getFacturePourChantier`), et son aperçu. */
async function brouillonRelu(ctx: Ctx, { chantierId, factureId }: { chantierId: string; factureId: string }) {
  const lue = await getFacturePourChantier(ctx, chantierId);
  assert.equal(lue?.facture.id, factureId);
  return { siret: lue!.facture.clientSiret, papier: await porteLeSiret(await genererPdfFacturePourApercu(ctx, factureId)) };
}

/** Émise : ce que la ligne a figé, la pièce archivée, son verrou et son XML. */
async function emise(ctx: Ctx, factureId: string) {
  await emettreFacture(ctx, factureId, new Date("2026-12-21T09:00:00Z"));
  const [f] = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx.select().from(factures).where(eq(factures.id, factureId)).limit(1)
  );
  assert.equal(f.statut, "emise");
  assert.ok(f.pdfStorageKey, "la facture émise n'a pas de pièce archivée");
  const octets = await lireObjet(f.pdfStorageKey!);
  const doc = await PDFDocument.load(octets, { ignoreEncryption: true, updateMetadata: false });
  const chiffre = doc.context.trailerInfo.Encrypt !== undefined;
  const xml = chiffre ? null : ((await joints(octets)).get("factur-x.xml")?.texte ?? null);
  return { siret: f.clientSiret, papier: await porteLeSiret(octets), xml };
}

async function papierDeLAvoir(ctx: Ctx, factureId: string) {
  const r = await faireUnAvoir(ctx, factureId, { portee: null, montantTtc: "60", motif: "Geste commercial" });
  assert.ok(r.ok, r.ok ? "" : r.refus);
  const [a] = await avoirsDeLaFacture(ctx, factureId);
  const pdf = await pdfDeLAvoir(ctx, a!.id);
  assert.ok(pdf, "le papier de l'avoir ne se relit pas");
  return porteLeSiret(pdf.pdf);
}

/** Le papier de la facture d'acompte d'un devis parti (rien d'autre ne garde son SIRET), ou son refus. */
async function factureDAcompte(ctx: Ctx, chantierId: string) {
  const paiementId = await acompteNote(ctx, chantierId);
  const faite = await faireLaFactureDAcompte(ctx, paiementId);
  if (!faite.ok) return { refus: faite.raison };
  const [lue] = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx.select({ id: facturesDAcompte.id }).from(facturesDAcompte).where(eq(facturesDAcompte.paiementId, paiementId))
  );
  const pdf = await pdfDeLaFactureDAcompte(ctx, lue!.id);
  return { papier: await porteLeSiret(pdf!.pdf) };
}

async function main() {
  await nettoyerBase();

  await test("une entreprise en France : le SIRET sur le devis, la facture, leur papier, la Factur-X, la facture d'acompte", async () => {
    const ctx = await contexte("france");
    const id = await client(ctx, "Paysages Ribault", "entreprise");
    const chantier = await chantierDe(ctx, id);
    assert.deepEqual(await devisDu(ctx, chantier), { siret: SIRET, papier: true }, "le devis");
    const facture = await factureDu(ctx, id);
    assert.deepEqual(await brouillonRelu(ctx, facture), { siret: SIRET, papier: true }, "la facture en brouillon");
    const partie = await emise(ctx, facture.factureId);
    assert.equal(partie.siret, SIRET);
    assert.equal(partie.papier, true, "le papier de la facture partie");
    assert.ok(partie.xml?.includes(SIREN_DANS_LE_XML), "la Factur-X ne porte pas le SIREN du client");

    await entreprisesRepo.mettreAJourEntreprise(ctx, { conditions: { acomptePourcent: "30" } });
    const pro = await devisParti(ctx, { nom: "SARL Bâtir Ouest", civilite: "entreprise", adresse: "3 quai des Docks, 44000 Nantes" });
    await parLaFiche(ctx, pro.clientId, { siret: SIRET });
    assert.deepEqual(await factureDAcompte(ctx, pro.chantierId), { papier: true }, "la facture d'acompte");
  });

  await test("repassée sur Mr, puis sur Mme : la fiche le garde, aucune pièce ne le porte, la facture part verrouillée ; revenue sur Entreprise, il revient", async () => {
    const ctx = await contexte("mr");
    const id = await client(ctx, "Morel", "mr");
    assert.equal((await clientsRepo.getClient(ctx, id))?.siret, SIRET, "repasser sur Mr a effacé le SIRET de la fiche");
    const chantier = await chantierDe(ctx, id);
    assert.deepEqual(await devisDu(ctx, chantier), { siret: null, papier: false }, "le devis d'un Mr");
    const facture = await factureDu(ctx, id);
    assert.deepEqual(await brouillonRelu(ctx, facture), { siret: null, papier: false }, "la facture d'un Mr");

    await parLaFiche(ctx, id, { civilite: "mme" });
    assert.deepEqual(await devisDu(ctx, chantier), { siret: null, papier: false }, "le devis d'une Mme");
    const partie = await emise(ctx, facture.factureId);
    assert.deepEqual(partie, { siret: null, papier: false, xml: null }, "la facture partie d'une Mme");
    assert.equal(await papierDeLAvoir(ctx, facture.factureId), false, "l'avoir d'une Mme porte un SIRET");

    await parLaFiche(ctx, id, { civilite: "entreprise" });
    assert.deepEqual(await devisDu(ctx, chantier), { siret: SIRET, papier: true }, "revenue sur Entreprise, le SIRET n'est pas revenu");
  });

  // Un particulier a sa facture d'acompte s'il la demande (sa « La A » du
  // 28 décembre 2026, `refusDeLaFactureDAcompte`) : elle ne porte pas le SIRET
  // resté sur sa fiche.
  await test("un particulier qui la demande a sa facture d'acompte, sans le SIRET resté sur sa fiche", async () => {
    const ctx = await contexte("acompte-mr");
    await entreprisesRepo.mettreAJourEntreprise(ctx, { conditions: { acomptePourcent: "30" } });
    const perso = await devisParti(ctx, { nom: "Morel", civilite: "mr", adresse: "3 allée des Pins, 44300 Nantes" });
    await parLaFiche(ctx, perso.clientId, { civilite: "entreprise", siret: SIRET });
    await parLaFiche(ctx, perso.clientId, { civilite: "mr" });
    const fiche = await clientsRepo.getClient(ctx, perso.clientId);
    assert.equal(fiche?.siret, SIRET, "le montage ne mesure rien : la fiche n'a plus de SIRET");
    assert.deepEqual(await factureDAcompte(ctx, perso.chantierId), { papier: false });
  });

  // La trouvaille 5 de la troisième revue : la pièce imprimait le nom figé du
  // devis et se jugeait sur celui de la fiche du jour.
  await test("la facture d'acompte se juge sur le nom qu'elle imprime : figé « Jean Morel », la fiche renommée en société n'y change rien, ni son bouton", async () => {
    const ctx = await contexte("acompte-renomme");
    await entreprisesRepo.mettreAJourEntreprise(ctx, { conditions: { acomptePourcent: "30" } });
    const parti = await devisParti(ctx, { nom: "Jean Morel", civilite: "entreprise", adresse: "3 allée des Pins, 44300 Nantes" });
    await parLaFiche(ctx, parti.clientId, { siret: SIRET });
    await parLaFiche(ctx, parti.clientId, { nom: "SARL Morel", civilite: null });
    const paiementId = await acompteNote(ctx, parti.chantierId);
    const note = (await acomptesDuChantier(ctx, parti.chantierId)).notes.find((n) => n.id === paiementId);
    assert.equal(note?.aFaire, false, "le planning offre « La faire » pour « Mr. Jean Morel »");
    // L'écran de la facture des travaux offre le même bouton, sous ses règlements :
    // lu avant la pièce, qui l'éteindrait de toute façon.
    const facture = await terminerChantier(ctx, parti.chantierId);
    const recu = (await reglementsRecus(ctx, facture.id)).find((x) => x.id === paiementId);
    assert.ok(recu, "l'acompte n'est pas sous la facture : le montage ne mesure rien");
    assert.equal(recu.factureDAcompteAFaire, false, "la facture offre « La faire » pour « Mr. Jean Morel »");
    // Demandée quand même (sa « La A » du 28 décembre 2026), elle se juge sur
    // « Jean Morel » : sans le SIRET de la fiche renommée en société.
    const faite = await faireLaFactureDAcompte(ctx, paiementId);
    assert.ok(faite.ok, `elle ne s'est pas faite : ${faite.ok ? "" : faite.raison}`);
    const pdf = await pdfDeLaFactureDAcompte(ctx, faite.factureDAcompte.id);
    assert.equal(await porteLeSiret(pdf!.pdf), false, "la facture d'acompte de « Jean Morel » porte le SIRET de la fiche");
  });

  await test("sa civilité retirée, un nom de personne : aucune pièce ne porte le SIRET resté sur la fiche", async () => {
    const ctx = await contexte("sans-civilite");
    const id = await client(ctx, "Jean Morel", null);
    const fiche = await clientsRepo.getClient(ctx, id);
    assert.equal(fiche?.civilite, null, "la civilité n'a pas été retirée");
    assert.equal(fiche?.siret, SIRET, "le montage ne mesure rien : la fiche n'a plus de SIRET");
    const chantier = await chantierDe(ctx, id);
    assert.deepEqual(await devisDu(ctx, chantier), { siret: null, papier: false }, "le devis de « Mr. Jean Morel » porte un SIRET");
    const facture = await factureDu(ctx, id);
    assert.deepEqual(await brouillonRelu(ctx, facture), { siret: null, papier: false }, "sa facture porte un SIRET");
    assert.deepEqual(await emise(ctx, facture.factureId), { siret: null, papier: false, xml: null }, "sa facture partie porte un SIRET");
  });

  await test("sa civilité retirée, un nom de société : le SIRET reste, et la facture part en Factur-X", async () => {
    const ctx = await contexte("sans-civilite-sarl");
    const id = await client(ctx, "SARL Les Tilleuls", null);
    const chantier = await chantierDe(ctx, id);
    assert.deepEqual(await devisDu(ctx, chantier), { siret: SIRET, papier: true }, "le devis");
    const facture = await factureDu(ctx, id);
    const partie = await emise(ctx, facture.factureId);
    assert.equal(partie.siret, SIRET);
    assert.ok(partie.xml?.includes(SIREN_DANS_LE_XML), "la Factur-X de « SARL Les Tilleuls » ne porte pas son SIREN");
  });

  // La trouvaille 6 de la troisième revue : la facture reprise d'un devis parti.
  await test("la facture reprise du devis envoyé : le SIRET d'une entreprise la suit, celui d'une fiche « Jean Morel » sans civilité jamais", async () => {
    const ctx = await contexte("reprise");
    for (const [nom, civilite, attendu] of [
      ["Paysages Ribault", "entreprise", { siret: SIRET, papier: true }],
      ["Jean Morel", null, { siret: null, papier: false }],
    ] as const) {
      const id = await client(ctx, nom, civilite);
      await parLaFiche(ctx, id, { telephone: "0698765432" });
      const chantier = await chantierDe(ctx, id);
      const d = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier);
      await devisRepo.envoyerDevis(ctx, d.id);
      const f = await terminerChantier(ctx, chantier);
      assert.deepEqual(await brouillonRelu(ctx, { chantierId: chantier, factureId: f.id }), attendu, `la facture de « ${nom} »`);
    }
  });

  await test("à l'étranger : ni sur le devis, ni sur la facture, ni dans un XML, ni sur la facture d'acompte ; décochée, il revient", async () => {
    const ctx = await contexte("etranger");
    const id = await client(ctx, "Jardins Lemaire", "entreprise");
    await parLaFiche(ctx, id, { aLEtranger: true });
    assert.equal((await clientsRepo.getClient(ctx, id))?.siret, SIRET, "cocher « À l'étranger » a effacé le SIRET de la fiche");
    const chantier = await chantierDe(ctx, id);
    assert.deepEqual(await devisDu(ctx, chantier), { siret: null, papier: false }, "le devis");
    const facture = await factureDu(ctx, id);
    assert.deepEqual(await brouillonRelu(ctx, facture), { siret: null, papier: false }, "la facture en brouillon");
    const partie = await emise(ctx, facture.factureId);
    assert.equal(partie.siret, null);
    assert.equal(partie.papier, false);
    assert.equal(partie.xml, null, "une entreprise à l'étranger a reçu une Factur-X");

    await entreprisesRepo.mettreAJourEntreprise(ctx, { conditions: { acomptePourcent: "30" } });
    const pro = await devisParti(ctx, { nom: "SARL Bâtir Ouest", civilite: "entreprise", adresse: "Rue du Lac 4, 1003 Lausanne, Suisse" });
    await parLaFiche(ctx, pro.clientId, { siret: SIRET, aLEtranger: true });
    assert.deepEqual(await factureDAcompte(ctx, pro.chantierId), { papier: false }, "la facture d'acompte");

    await parLaFiche(ctx, id, { aLEtranger: false });
    assert.deepEqual(await devisDu(ctx, chantier), { siret: SIRET, papier: true }, "décochée, le SIRET n'est pas revenu");
  });

  await test("un client public : le SIRET reste sur ses pièces, Chorus Pro le demande", async () => {
    const ctx = await contexte("public");
    const id = await client(ctx, "Mairie de Rezé", "public");
    const chantier = await chantierDe(ctx, id);
    assert.deepEqual(await devisDu(ctx, chantier), { siret: SIRET, papier: true }, "le devis");
    const facture = await factureDu(ctx, id);
    assert.deepEqual(await brouillonRelu(ctx, facture), { siret: SIRET, papier: true }, "la facture");
  });

  // Sa question du 27 décembre 2026, « je sais pas va te renseigner » : le SIREN
  // du client est une mention de la facture (242 nonies A, I-1°) au 1er
  // septembre 2027 pour une PME ou une micro-entreprise.
  await test("le SIRET du client exigé au 1er septembre 2027, heure de Paris : d'une entreprise en France et d'un client public, jamais d'un particulier ni d'une entreprise à l'étranger", async () => {
    const ctx = await contexte("exige");
    const veille = new Date("2027-08-31T21:59:00Z"); // 23 h 59 à Paris
    const jour = new Date("2027-08-31T22:00:00Z"); // minuit à Paris
    const manqueLeSiret = async (factureId: string, quand: Date) =>
      (await manquesDeLaFactureAEmettre(ctx, factureId, quand)).some((m) => m.cle === "client-siret");
    const sansSiret = async (nom: string, change: Partial<SesCoordonnees>) => {
      const fiche = await clientsRepo.creerClient(ctx, { nom });
      await parLaFiche(ctx, fiche.id, { adresse: "18 avenue de la Gare, 33000 Bordeaux", ...change });
      return { clientId: fiche.id, factureId: (await factureDu(ctx, fiche.id)).factureId };
    };
    const ribault = await sansSiret("Paysages Ribault", { civilite: "entreprise" });
    // Le jour du lot, pas l'horloge : à l'horloge, ce cas rougirait le 1er
    // septembre 2027 (trouvaille 3 de la quatrième revue).
    assert.equal(await manqueLeSiret(ribault.factureId, new Date("2026-12-27T12:00:00Z")), false, "exigé le 27 décembre 2026");
    assert.equal(await manqueLeSiret(ribault.factureId, veille), false, "exigé la veille");
    assert.equal(await manqueLeSiret(ribault.factureId, jour), true, "pas exigé d'une entreprise le 1er septembre 2027");
    await parLaFiche(ctx, ribault.clientId, { siret: SIRET });
    assert.equal(await manqueLeSiret(ribault.factureId, jour), false, "tapé sur sa fiche, il manque encore");
    assert.equal(await manqueLeSiret((await sansSiret("Mairie de Rezé", { civilite: "public" })).factureId, jour), true, "pas exigé d'un client public");
    assert.equal(await manqueLeSiret((await sansSiret("SARL Les Tilleuls", { civilite: null })).factureId, jour), true, "pas exigé d'une société sans civilité");
    assert.equal(await manqueLeSiret((await sansSiret("Morel", { civilite: "mr" })).factureId, jour), false, "exigé d'un particulier");
    assert.equal(await manqueLeSiret((await sansSiret("Jean Morel", { civilite: null })).factureId, jour), false, "exigé d'un nom de personne");
    const weber = await sansSiret("Gartenbau Weber", { civilite: "entreprise", aLEtranger: true });
    assert.equal(await manqueLeSiret(weber.factureId, jour), false, "exigé d'une entreprise à l'étranger");
  });

  await test("la facture d'acompte attend le même SIRET au 1er septembre 2027, et le porte une fois tapé", async () => {
    const ctx = await contexte("exige-acompte");
    await entreprisesRepo.mettreAJourEntreprise(ctx, { conditions: { acomptePourcent: "30" } });
    const jour = new Date("2027-08-31T22:00:00Z"); // minuit à Paris
    const parti = await devisParti(ctx, { nom: "Paysages Ribault", civilite: "entreprise", adresse: "18 avenue de la Gare, 33000 Bordeaux" });
    const paiementId = await acompteNote(ctx, parti.chantierId);
    const refusee = await faireLaFactureDAcompte(ctx, paiementId, jour);
    assert.match(refusee.ok ? "elle est partie" : refusee.raison, /SIRET du client/);
    await parLaFiche(ctx, parti.clientId, { siret: SIRET });
    const faite = await faireLaFactureDAcompte(ctx, paiementId, jour);
    assert.ok(faite.ok, faite.ok ? "" : faite.raison);
    const [lue] = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
      tx.select({ id: facturesDAcompte.id }).from(facturesDAcompte).where(eq(facturesDAcompte.paiementId, paiementId))
    );
    assert.equal(await porteLeSiret((await pdfDeLaFactureDAcompte(ctx, lue!.id))!.pdf), true, "son papier ne porte pas le SIRET tapé");
  });

  // Sa réponse du 27 décembre 2026 : *« ok, de toute façon il écrira MR si besoin »*.
  await test("une collectivité sans pastille : ni « Mr. » au nom du chantier créé, ni sur son devis ; son « Mr » touché, si", async () => {
    const ctx = await contexte("college");
    const { id: chantierId } = await creerChantierAction({ nomClient: "Collège Jules Verne", adresseChantier: "2 rue Haute, 44000 Nantes" });
    const chantier = await chantiersRepo.getChantier(ctx, chantierId);
    assert.equal(chantier?.nom, "Collège Jules Verne", "le chantier s'appelle « Mr. Collège Jules Verne »");
    await prixRepo.ajouterLignePrix(ctx, chantierId, "Taille des haies", "1000.00", { quantite: "1", prixUnitaire: "1000.00", unite: "forfait", tauxTva: "20.00" });
    const d = await devisRepo.getOuCreerDevisBrouillon(ctx, chantierId);
    const texte = await texteDuPdf(new Uint8Array(await devisRepo.genererPdfPourApercu(ctx, d.id)));
    assert.match(texte, /Collège Jules Verne/, "le devis ne nomme pas le collège : le montage ne mesure rien");
    assert.doesNotMatch(texte, /Mr\.\s*Collège/, "le devis écrit « Mr. Collège Jules Verne »");

    const { id: autre } = await creerChantierAction({ nomClient: "Hôpital", civilite: "mr", adresseChantier: "2 rue Haute, 44000 Nantes" });
    assert.equal((await chantiersRepo.getChantier(ctx, autre))?.nom, `${CIVILITES.mr} Hôpital`, "son « Mr » touché ne compte plus");
  });

  await test("un SIRET tapé sous Mr ne s'écrit nulle part : ni par la fiche, ni par la création du chantier", async () => {
    const ctx = await contexte("tape");
    const fiche = await clientsRepo.creerClient(ctx, { nom: "Durand" });
    // Le formulaire garde ce qui a été tapé sous « Entreprise », puis « Mr » touché.
    await parLaFiche(ctx, fiche.id, { civilite: "mr", siret: "812 345" });
    assert.equal((await clientsRepo.getClient(ctx, fiche.id))?.siret, null, "la fiche d'un Mr a reçu un SIRET");

    const { id: chantierId } = await creerChantierAction({ nomClient: "Lefèvre", civilite: "mr", siret: SIRET, adresseChantier: "2 rue Haute, 44000 Nantes" });
    const clientDuChantier = (await chantiersRepo.getChantier(ctx, chantierId))?.clientId;
    assert.ok(clientDuChantier, "la création n'a pas fait de fiche");
    assert.equal((await clientsRepo.getClient(ctx, clientDuChantier))?.siret, null, "la création du chantier a écrit un SIRET sous Mr");
  });

  await test("une entreprise à l'étranger : le SIRET tapé ne s'écrit sur sa fiche par aucune des portes qui la complètent", async () => {
    // La seconde fusion du 28 décembre 2026 : `main` a fait une seule porte pour
    // les chemins qui complètent sa fiche (`completerSaFicheDeLaSaisie`), qui
    // lisait les cases de sa civilité sans « À l'étranger ». Chaque porte est
    // jouée sur sa propre fiche, et une fiche en France témoigne qu'elle écrit.
    const ctx = await contexte("etranger-portes");
    const ADRESSE = "Hauptstrasse 4, 8001 Zürich, Suisse";
    const saisie = (nom: string) => ({ nomClient: nom, civilite: "entreprise" as const, siret: SIRET, adresseChantier: ADRESSE });
    const portes: Array<[string, (fiche: string, nom: string) => Promise<unknown>]> = [
      ["la création, venue de sa fiche ou reconnue à l'écran", (fiche, nom) => creerChantierAction({ clientId: fiche, ...saisie(nom) })],
      ["la création, retrouvée par son nom", async (fiche, nom) => {
        const { id } = await creerChantierAction(saisie(nom));
        assert.equal((await chantiersRepo.getChantier(ctx, id))?.clientId, fiche, `« ${nom} » n'a pas été retrouvé : rien n'est mesuré`);
      }],
      ["« Facturer » sur le devis qui attend", async (fiche, nom) => {
        assert.deepEqual(await garderSurSaFicheAction(fiche, saisie(nom)), { ok: true });
      }],
      ["la reprise d'un chantier qui porte sa fiche", async (fiche, nom) => {
        const chantier = await chantierDe(ctx, fiche);
        assert.deepEqual(await reprendreChantierAction(chantier, saisie(nom)), { ok: true });
      }],
      ["la reprise d'un chantier sans client, retrouvé par son nom", async (fiche, nom) => {
        const chantier = await chantiersRepo.creerChantier(ctx, { nom: "Photo du jardin", adresseChantier: ADRESSE });
        assert.deepEqual(await reprendreChantierAction(chantier.id, saisie(nom)), { ok: true });
        assert.equal((await chantiersRepo.getChantier(ctx, chantier.id))?.clientId, fiche, `« ${nom} » n'a pas été retrouvé : rien n'est mesuré`);
      }],
    ];
    for (const [i, [porte, passer]] of portes.entries()) {
      for (const aLEtranger of [true, false]) {
        const nom = `${aLEtranger ? "Gartenbau" : "Paysages"} Porte ${i + 1}`;
        const fiche = await clientsRepo.creerClient(ctx, { nom, civilite: "entreprise" });
        await parLaFiche(ctx, fiche.id, { aLEtranger });
        await passer(fiche.id, nom);
        const relue = await clientsRepo.getClient(ctx, fiche.id);
        assert.equal(relue?.aLEtranger, aLEtranger, `${porte} : la case « À l'étranger » a bougé`);
        assert.equal(relue?.siret ?? null, aLEtranger ? null : SIRET, `${porte}, ${aLEtranger ? "à l'étranger" : "en France"}`);
      }
    }
  });

  // La fusion des lots du 29 décembre 2026 : la 9 refusait, `main` passait en
  // silence et la facture se faisait pour un client effacé entre-temps.
  await test("« Facturer » sur le devis qui attend, son client effacé entre-temps : il le dit, et rien ne s'écrit", async () => {
    const ctx = await contexte("efface-entre-temps");
    const fiche = await clientsRepo.creerClient(ctx, { nom: "Paysages Ribault", civilite: "entreprise" });
    assert.ok(await effacerClient(ctx, fiche.id), "le client n'a pas été effacé : rien n'est mesuré");
    assert.deepEqual(await garderSurSaFicheAction(fiche.id, { nomClient: "Paysages Ribault", civilite: "entreprise", siret: SIRET, adresseChantier: "8 rue des Lilas, 44000 Nantes" }), {
      ok: false,
      raison: "Ce client n'existe plus. Retapez son nom.",
    });
  });

  await test("une pièce partie garde le SIRET du jour, son avoir aussi, même la fiche repassée sur Mr", async () => {
    const ctx = await contexte("partie");
    const id = await client(ctx, "Paysages Ribault", "entreprise");
    const facture = await factureDu(ctx, id);
    await emise(ctx, facture.factureId);
    await parLaFiche(ctx, id, { civilite: "mr" });
    const [f] = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
      tx.select({ siret: factures.clientSiret }).from(factures).where(eq(factures.id, facture.factureId)).limit(1)
    );
    assert.equal(f.siret, SIRET, "la facture partie a perdu le SIRET de ce jour-là");
    assert.equal(await papierDeLAvoir(ctx, facture.factureId), true, "l'avoir ne redit pas sa facture");
  });

  console.log(`\n${passed} réussi(s), ${failed} échec(s)`);
  await pool.end();
  if (failed > 0) process.exit(1);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end();
  process.exit(1);
});
