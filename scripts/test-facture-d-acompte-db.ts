import assert from "node:assert/strict";
import { pool } from "../src/server/db/client";
import { withEntreprise } from "../src/server/db/with-entreprise";
import { nettoyerBase } from "./_test-db";
import { colonne, onglet, texteDuPdf, serre } from "./_simulation-du-dossier";
import { AUJOURDHUI, acompteNote, devisParti } from "./_facture-d-acompte";
import { jourIso } from "../src/lib/jour";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as clientsRepo from "../src/server/repositories/clients";
import { ajouterLigneDeFacture, creerFactureSansDevis, emettreFacture, majLigneDeFacture, releveTvaCollectee, terminerChantier } from "../src/server/repositories/factures";
import { chargerFicheClient } from "../src/server/repositories/fiche-client";
import { sourcesDuDossier } from "../src/server/repositories/dossier-client";
import {
  acomptesDuChantier,
  corrigerAcompteDuChantier,
  facturesAvecPaiements,
  majReglementRecu,
  reglerMethodeDesTaux,
  noterAcompteDuChantier,
  reglementsRecus,
  retirerAcompteDuChantier,
  retirerPaiement,
  retirerReglementRecu,
} from "../src/server/repositories/paiements-facture";
import {
  factureDAcompteParJeton,
  faireLaFactureDAcompte,
  noterLAcompteEtFaireSaFacture,
  pdfDeLaFactureDAcompte,
  lireLesFacturesDAcompte,
  pdfFactureDAcompteParJeton,
  preparerLienFactureDAcompte,
} from "../src/server/repositories/factures-d-acompte";
import { apercuSuppressionClient } from "../src/server/repositories/donnees-client";
import { nomSurLaFacture } from "../src/lib/acomptes-facture";
import { piecesDesAcomptes } from "../src/lib/dossier-du-comptable";
import { DOSSIER_EN_COURS, piecesTrouvees, rangsDuDossierEnCours, situationDeLaRangee } from "../src/lib/acces-comptable";
import { exerciceDuJour } from "../src/lib/exercice";
import { nomSur } from "../src/lib/rangement-sauvegarde";
import { composerLeDossier } from "../src/server/dossier-comptable";
import { dossierEnCoursDuClient, passerChezLeClient, pieceDuDossierAuCabinet, piecesDeLExercice, zipPourLeComptable } from "../src/server/repositories/acces-comptables";
import { arreter } from "./_annulation-au-dossier";
import { EMAIL_DU_CABINET, entrer, inviterLeCabinet } from "./_session-de-la-comptable";
import type { Ctx } from "../src/server/repositories/context";
import { IDENTITE_EN_REGLE, mettreEnRegle } from "./_entreprise-en-regle";
import { nomAvecForme } from "../src/lib/formes-juridiques";

/** Le nom que sa pièce dit, sa forme juridique en règle comprise (`nomAvecForme`). */
const avecSaForme = (nom: string) => nomAvecForme(nom, IDENTITE_EN_REGLE.formeJuridique);

/**
 * LA FACTURE D'ACOMPTE — sa B du 22 décembre 2026 (migration 0256,
 * `appli/soignee/facture-d-acompte.html`).
 *
 * Par le dépôt, sous `atlas_app`, donc sous la RLS, y compris la lecture
 * publique par jeton (`CLAUDE.md` §5 : un chemin public s'éprouve sous le rôle
 * de l'application, les suites navigateur traversent la RLS). « La faire » sous
 * l'acompte d'un client professionnel : numérotée dans la suite des factures,
 * son papier titré, sa TVA celle que l'acompte a figée ; offerte d'office au
 * seul professionnel, refusée sans adresse ou deux fois ; sur la facture, sans
 * devis et pour tout client, d'un seul geste avec son acompte (sa A du
 * 28 décembre 2026) ; l'acompte facturé ne se retire plus, et ne change plus
 * ni de montant, ni de jour, ni de moyen, par aucune porte (son nom et le
 * numéro de son chèque, si) ; la facture des travaux la nomme ; son
 * lien ne sert qu'elle, et pas après son terme ; une autre entreprise n'en voit
 * rien ; l'effacement d'un client la dit gardée.
 */

let echecs = 0;
async function essai(nom: string, fn: () => Promise<void> | void) {
  try {
    await fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

/** Une lecture nue dans le contexte de l'entreprise : sans lui, la RLS rendrait zéro ligne. */
async function lire<T extends Record<string, unknown>>(ctx: Ctx, requete: string, valeurs: unknown[] = []): Promise<T[]> {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    await c.query("SELECT set_config('app.entreprise_id', $1, true)", [ctx.entrepriseId]);
    const { rows } = await c.query<T>(requete, valeurs);
    await c.query("COMMIT");
    return rows;
  } finally {
    c.release();
  }
}

async function main() {
  // Un registre qui ne répond pas : un SIRET retapé reste à confirmer.
  process.env.REGISTRE_ENTREPRISES_BASE = "http://127.0.0.1:9";
  await nettoyerBase();
  const nouvelle = async (nom: string) => {
    const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise(
      { nom },
      { email: `facture-d-acompte-${Math.random().toString(36).slice(2)}@essai.local`, nom: "Patron" }
    );
    const ctx: Ctx = { utilisateurId, entrepriseId: entreprise.id };
    await entreprisesRepo.mettreAJourEntreprise(ctx, { conditions: { acomptePourcent: "30" } });
    // Une facture d'acompte est une facture : Mon entreprise en règle, ce qu'il
    // facture compris (migration 0262), sans quoi elle se refuse.
    await mettreEnRegle(ctx);
    return ctx;
  };
  const ctx = await nouvelle("Atelier Démo");
  const autre = await nouvelle("Atelier voisin");

  console.log("\n=== La faire ===\n");
  const pro = await devisParti(ctx, { nom: "SARL Bâtir Ouest", civilite: "entreprise", adresse: "3 quai des Docks, 44000 Nantes", siret: "552 100 554 00025" });
  const paiementId = await acompteNote(ctx, pro.chantierId);
  let factureDAcompteId = "";
  let numero = "";

  await essai("le planning offre « La faire » sous l'acompte d'un client professionnel", async () => {
    const a = await acomptesDuChantier(ctx, pro.chantierId);
    assert.equal(a.facturesDAcompte, true);
    assert.equal(a.notes[0]?.factureDAcompte, null);
    assert.equal(a.notes[0]?.aFaire, true);
  });

  await essai("faite, elle prend le numéro suivant des factures et sa TVA est celle figée sur l'acompte", async () => {
    const r = await faireLaFactureDAcompte(ctx, paiementId);
    if (!r.ok) throw new Error(`refusée : ${r.raison}`);
    factureDAcompteId = r.factureDAcompte.id;
    numero = r.factureDAcompte.numero;
    const [l] = await lire<{ numero: string; ht: string; tva: string; ttc: string; devis: string; client: string }>(
      ctx,
      `SELECT numero, total_ht::text AS ht, total_tva::text AS tva, total_ttc::text AS ttc, devis_numero AS devis, client_nom AS client
         FROM factures_d_acompte WHERE id = $1`,
      [factureDAcompteId]
    );
    assert.ok(l, "la facture d'acompte n'est pas en base");
    assert.deepEqual([l.ht, l.tva, l.ttc, l.devis], ["300.00", "60.00", "360.00", pro.devis]);
    const [compteur] = await lire<{ n: number }>(ctx, "SELECT count(*)::int AS n FROM factures_d_acompte WHERE numero = $1", [numero]);
    assert.equal(compteur?.n, 1);
  });

  await essai("son papier est titré « FACTURE D'ACOMPTE », nomme le devis et dit l'acompte reçu", async () => {
    const piece = await pdfDeLaFactureDAcompte(ctx, factureDAcompteId);
    assert.ok(piece, "le papier ne se lit pas");
    const texte = serre(await texteDuPdf(new Uint8Array(piece.pdf)));
    assert.ok(texte.includes("FACTURED'ACOMPTE") || texte.includes("FACTURED’ACOMPTE"), `pas de titre : ${texte.slice(0, 300)}`);
    assert.ok(texte.includes(serre(`Acompte sur le devis n° ${pro.devis}`)), "la ligne ne nomme pas le devis");
    assert.ok(texte.includes("Acompteréuparchèque") || texte.includes("Acomptereçuparchèque"), "la note de l'acompte reçu manque");
    assert.ok(texte.includes(serre(numero)), "son numéro n'est pas sur le papier");
  });

  await essai("le planning nomme sa facture d'acompte, et ne la refait pas", async () => {
    const a = await acomptesDuChantier(ctx, pro.chantierId);
    assert.deepEqual(a.notes[0]?.factureDAcompte, { id: factureDAcompteId, numero });
    const r = await faireLaFactureDAcompte(ctx, paiementId);
    assert.equal(r.ok, false);
    assert.match(r.ok ? "" : r.raison, new RegExp(`déjà sa facture d'acompte, n° ${numero}`));
  });

  console.log("\n=== Les refus ===\n");

  await essai("un particulier : « La faire » ne s'offre pas d'office, mais elle se fait s'il la demande", async () => {
    // Sa A du 28 décembre 2026 : une cliente particulière veut sa facture
    // d'acompte. La loi ne la lui doit pas (CGI art. 289, I-1-a), elle n'est
    // donc pas proposée sous chaque acompte ; demandée, elle se fait.
    const p = await devisParti(ctx, { nom: "Aubert", civilite: "mr", adresse: "1 rue Basse, 84000 Avignon" });
    const id = await acompteNote(ctx, p.chantierId);
    assert.equal((await acomptesDuChantier(ctx, p.chantierId)).facturesDAcompte, false);
    const r = await faireLaFactureDAcompte(ctx, id);
    assert.ok(r.ok, r.ok ? "" : `refusée : ${r.raison}`);
  });

  await essai("sans adresse du client, elle ne se fait pas, et aucun numéro n'est pris", async () => {
    const s = await devisParti(ctx, { nom: "SAS Sans Adresse", civilite: "entreprise", siret: "552 100 554 00025" });
    const id = await acompteNote(ctx, s.chantierId);
    const [avant] = await lire<{ n: number }>(ctx, "SELECT count(*)::int AS n FROM factures_d_acompte");
    const r = await faireLaFactureDAcompte(ctx, id);
    assert.equal(r.ok, false);
    assert.match(r.ok ? "" : r.raison, /adresse/);
    const [apres] = await lire<{ n: number }>(ctx, "SELECT count(*)::int AS n FROM factures_d_acompte");
    assert.equal(apres?.n, avant?.n);
  });

  const chezLeRegistre = await nouvelle("Atelier du registre");
  const auRegistre = await devisParti(chezLeRegistre, { nom: "SARL Le Registre", civilite: "entreprise", adresse: "5 rue Neuve, 44000 Nantes", siret: "552 100 554 00025" });
  const acompteAuRegistre = await acompteNote(chezLeRegistre, auRegistre.chantierId);
  const aucuneFaite = async () => (await lire<{ n: number }>(chezLeRegistre, "SELECT count(*)::int AS n FROM factures_d_acompte"))[0]?.n;

  await essai("son SIRET retapé, que le registre n'a pas encore confirmé : elle attend, comme la facture des travaux, sans prendre de numéro", async () => {
    await entreprisesRepo.mettreAJourEntreprise(chezLeRegistre, { siret: "732 829 320 00074" });
    const r = await faireLaFactureDAcompte(chezLeRegistre, acompteAuRegistre);
    assert.equal(r.ok, false, "la facture d'acompte est partie sur un SIRET que le registre n'a pas confirmé");
    assert.match(r.ok ? "" : r.raison, /registre des entreprises n'a pas encore confirmé/);
    assert.equal(await aucuneFaite(), 0);
  });

  await essai("son SIRET effacé de Mon entreprise : elle attend aussi", async () => {
    await entreprisesRepo.mettreAJourEntreprise(chezLeRegistre, { siret: "" });
    const r = await faireLaFactureDAcompte(chezLeRegistre, acompteAuRegistre);
    assert.equal(r.ok, false, "la facture d'acompte est partie sans SIRET");
    assert.match(r.ok ? "" : r.raison, /votre SIRET/);
    assert.equal(await aucuneFaite(), 0);
  });

  await essai("une autre entreprise ne la fait pas, ne la lit pas, ne la voit pas", async () => {
    const r = await faireLaFactureDAcompte(autre, paiementId);
    assert.equal(r.ok, false);
    assert.equal(await pdfDeLaFactureDAcompte(autre, factureDAcompteId), null);
    const lignes = await lire<{ n: number }>(autre, "SELECT count(*)::int AS n FROM factures_d_acompte");
    assert.equal(lignes[0]?.n, 0);
  });

  await essai("sans contexte d'entreprise, la table ne rend rien (FORCE RLS)", async () => {
    const { rows } = await pool.query<{ n: number }>("SELECT count(*)::int AS n FROM factures_d_acompte");
    assert.equal(rows[0]?.n, 0);
  });

  console.log("\n=== L'acompte facturé est tenu ===\n");

  await essai("il ne se corrige plus au planning", async () => {
    const r = await corrigerAcompteDuChantier(ctx, paiementId, { date: AUJOURDHUI, montant: "400.00", moyen: "cheque" });
    assert.equal(r.ok, false);
    assert.match(r.ok ? "" : r.raison, /facture d'acompte/);
  });

  await essai("il ne se retire plus au planning", async () => {
    const r = await retirerAcompteDuChantier(ctx, paiementId);
    assert.equal(r.ok, false);
    assert.match(r.ok ? "" : r.raison, /facture d'acompte/);
  });

  await essai("ni par la porte de Ma TVA", async () => {
    assert.match((await retirerPaiement(ctx, paiementId)) ?? "", /facture d'acompte/);
    const [l] = await lire<{ n: number }>(ctx, "SELECT count(*)::int AS n FROM paiements_facture WHERE id = $1", [paiementId]);
    assert.equal(l?.n, 1, "l'acompte facturé est parti");
  });

  await essai("la base aussi refuse de le supprimer : la clé n'a pas de cascade", async () => {
    const c = await pool.connect();
    try {
      await c.query("BEGIN");
      await c.query("SELECT set_config('app.entreprise_id', $1, true)", [ctx.entrepriseId]);
      await assert.rejects(c.query("DELETE FROM paiements_facture WHERE id = $1", [paiementId]));
    } finally {
      await c.query("ROLLBACK");
      c.release();
    }
  });

  await essai("la pièce ne se modifie pas en base", async () => {
    const c = await pool.connect();
    try {
      await c.query("BEGIN");
      await c.query("SELECT set_config('app.entreprise_id', $1, true)", [ctx.entrepriseId]);
      await assert.rejects(c.query("UPDATE factures_d_acompte SET total_ttc = total_ttc WHERE id = $1", [factureDAcompteId]));
    } finally {
      await c.query("ROLLBACK");
      c.release();
    }
  });

  console.log("\n=== Sur la facture des travaux ===\n");
  let factureId = "";

  await essai("la facture née reprend l'acompte, qui nomme sa facture d'acompte", async () => {
    factureId = (await terminerChantier(ctx, pro.chantierId)).id;
    const recus = await reglementsRecus(ctx, factureId);
    assert.equal(recus.length, 1);
    assert.equal(recus[0]?.factureDAcompte, numero);
    assert.match(nomSurLaFacture(recus[0]!, []), new RegExp(`, facture ${numero}$`));
  });

  await essai("RÉGRESSION — sur la facture, le numéro de son chèque se tape encore : sa facture d'acompte ne l'imprime pas", async () => {
    // Trouvé par la revue du 28 décembre 2026 : noté par « Facture d'acompte »,
    // le chèque naissait sans numéro et la ligne gelée ne le prenait plus ;
    // la facture des travaux le liste sous « Montants versés ».
    const [avant] = await lire<{ moyen: string }>(ctx, "SELECT moyen FROM paiements_facture WHERE id = $1", [paiementId]);
    assert.equal(avant?.moyen, "cheque", "l'acompte n'est pas un chèque : le cas ne prouverait rien");
    const numero = await majReglementRecu(ctx, paiementId, { numero: "1234567" });
    assert.equal(numero.ok, true, numero.ok ? "" : numero.raison);
    const [l] = await lire<{ numero: string | null }>(ctx, "SELECT numero FROM paiements_facture WHERE id = $1", [paiementId]);
    assert.equal(l?.numero, "1234567");
    const moyen = await majReglementRecu(ctx, paiementId, { moyen: "virement" });
    assert.equal(moyen.ok, false, "le moyen d'un acompte facturé change : sa facture d'acompte mentirait");
  });

  await essai("sur la facture, son nom se change, pas son montant, et il ne se retire pas", async () => {
    // Une marque posée sur la TVA figée : le changement de nom doit la garder
    // telle quelle, et non la recalculer, sans quoi l'acompte ne dirait plus
    // la TVA que sa facture d'acompte porte (un recalcul la rendrait sans marque).
    await lire(ctx, `UPDATE paiements_facture SET tva_de_l_acompte = jsonb_set(tva_de_l_acompte, '{client}', '"marque"') WHERE id = $1`, [paiementId]);
    const nom = await majReglementRecu(ctx, paiementId, { libelle: "Acompte à la signature" });
    assert.equal(nom.ok, true, nom.ok ? "" : nom.raison);
    const montant = await majReglementRecu(ctx, paiementId, { montant: "400.00" });
    assert.equal(montant.ok, false);
    const retrait = await retirerReglementRecu(ctx, paiementId);
    assert.equal(retrait.ok, false);
    const [l] = await lire<{ client: string | null }>(ctx, "SELECT tva_de_l_acompte->>'client' AS client FROM paiements_facture WHERE id = $1", [paiementId]);
    assert.equal(l?.client, "marque", "le changement de nom a recalculé la TVA que sa facture d'acompte porte");
  });

  await essai("un acompte sans facture d'acompte se dit comme avant", async () => {
    assert.equal(nomSurLaFacture({ solde: false, libelle: "Arrhes", acompteRang: null, factureDAcompte: null }, []), "Arrhes");
  });

  console.log("\n=== Partout où il la cherche ===\n");

  await essai("sa fiche client la range avec ses factures, et son dossier l'emporte", async () => {
    const fiche = await chargerFicheClient(ctx, pro.clientId);
    const piece = fiche?.pieces.factures.find((p) => p.id === factureDAcompteId);
    assert.ok(piece, "la facture d'acompte manque à la colonne des factures du client");
    assert.equal(piece.titre, `n° ${numero}`);
    assert.equal(piece.href, `/api/factures/acompte/${factureDAcompteId}/pdf`);
    const sources = await sourcesDuDossier(ctx, [{ registre: "factures", piece }]);
    const source = sources.get(factureDAcompteId);
    assert.ok(source && "cle" in source && source.cle, "le dossier du client ne sait pas où lire son papier");
  });

  await essai("la facture partie, Ma TVA la nomme sur l'acompte, qui n'offre plus sa croix", async () => {
    await emettreFacture(ctx, factureId, new Date());
    const enAttente = await facturesAvecPaiements(ctx);
    const p = enAttente.find((f) => f.id === factureId)?.paiements.find((x) => x.id === paiementId);
    assert.ok(p, "l'acompte manque à la facture partie");
    assert.equal(p.factureDAcompte, numero);
  });

  await essai("au FEC, l'acompte a pour pièce sa facture d'acompte, et une autre entreprise ne la lit pas", async () => {
    const lire = (de: typeof ctx) => withEntreprise(de.utilisateurId, de.entrepriseId, lireLesFacturesDAcompte);
    const pieces = piecesDesAcomptes(await lire(ctx));
    assert.deepEqual(pieces.get(paiementId), { numero, date: AUJOURDHUI });
    assert.equal((await lire(autre)).length, 0);
  });

  console.log("\n=== « La faire » sur la facture des travaux ===\n");

  await essai("repris par la facture avant sa facture d'acompte, l'acompte offre « La faire » sous lui, et elle se fait", async () => {
    const tard = await devisParti(ctx, { nom: "SAS Démo Charpente", civilite: "entreprise", adresse: "5 rue du Port, 44000 Nantes", siret: "552 100 554 00025" });
    const id = await acompteNote(ctx, tard.chantierId);
    const travaux = (await terminerChantier(ctx, tard.chantierId)).id;
    const avant = (await reglementsRecus(ctx, travaux)).find((r) => r.id === id);
    assert.equal(avant?.factureDAcompteAFaire, true, "« La faire » ne s'offre pas sur la facture des travaux");
    const r = await faireLaFactureDAcompte(ctx, id);
    assert.ok(r.ok, r.ok ? "" : r.raison);
    const apres = (await reglementsRecus(ctx, travaux)).find((x) => x.id === id);
    assert.equal(apres?.factureDAcompteAFaire, false);
    assert.equal(apres?.factureDAcompte, r.factureDAcompte.numero);
  });

  await essai("la facture des travaux partie, elle ne se fait plus : elle reprend déjà l'acompte", async () => {
    const partie = await devisParti(ctx, { nom: "SCI Démo Toits", civilite: "entreprise", adresse: "7 rue Haute, 44000 Nantes", siret: "552 100 554 00025" });
    const id = await acompteNote(ctx, partie.chantierId);
    const travaux = (await terminerChantier(ctx, partie.chantierId)).id;
    const emise = await emettreFacture(ctx, travaux, new Date());
    const g = (await reglementsRecus(ctx, travaux)).find((x) => x.id === id);
    assert.equal(g?.factureDAcompteAFaire, false, "« La faire » s'offre sous une facture partie");
    const r = await faireLaFactureDAcompte(ctx, id);
    assert.equal(r.ok, false);
    assert.match(r.ok ? "" : r.raison, /est partie : elle reprend déjà cet acompte/);
    const [n] = await lire<{ n: number }>(ctx, "SELECT count(*)::int AS n FROM factures_d_acompte WHERE paiement_id = $1", [id]);
    assert.equal(n?.n, 0);
    assert.ok(emise, "la facture n'est pas partie : le cas ne mesure rien");
  });

  await essai("sans devis parti, l'acompte n'offre pas « La faire » au planning", async () => {
    const client = await clientsRepo.creerClient(ctx, { nom: "SARL Démo Sans Devis", civilite: "entreprise", adresse: "9 rue Basse, 44000 Nantes", telephone: "0698765432" });
    await clientsRepo.mettreAJourClient(ctx, client.id, { siret: "552 100 554 00025" });
    const chantier = await chantiersRepo.creerChantier(ctx, { nom: "Clôture", adresseChantier: "9 rue Basse, 44000 Nantes", clientId: client.id });
    const n = await noterAcompteDuChantier(ctx, chantier.id, { date: AUJOURDHUI, montant: "200.00", moyen: "cheque" });
    assert.ok(n.ok, n.ok ? "" : n.raison);
    const a = await acomptesDuChantier(ctx, chantier.id);
    assert.equal(a.facturesDAcompte, true);
    assert.equal(a.notes[0]?.aFaire, false);
  });

  console.log("\n=== Son lien, sans compte ===\n");
  let jeton = "";

  await essai("le lien se prépare une fois ; le canal choisi ensuite corrige le registre", async () => {
    const r = await preparerLienFactureDAcompte(ctx, factureDAcompteId, "sms");
    if (!r.ok) throw new Error(r.raison);
    jeton = r.jeton;
    const encore = await preparerLienFactureDAcompte(ctx, factureDAcompteId, "email");
    assert.equal(encore.ok && encore.jeton, jeton, "un second lien est né");
    const [e] = await lire<{ canal: string; n: number }>(ctx, "SELECT max(canal) AS canal, count(*)::int AS n FROM envois_factures_d_acompte");
    assert.deepEqual([e?.canal, e?.n], ["email", 1]);
  });

  await essai("le client lit sa pièce et son papier par le jeton, sous atlas_app", async () => {
    const p = await factureDAcompteParJeton(jeton);
    assert.ok(p, "la page du client ne lit rien : la RLS a mangé la lecture");
    assert.equal(p.numero, numero);
    assert.equal(p.entrepriseNom, avecSaForme("Atelier Démo"));
    const f = await pdfFactureDAcompteParJeton(jeton);
    assert.ok(f && f.octets.length > 1000, "le papier ne se lit pas par le lien");
  });

  // La revue du 27 décembre 2026 : son PDF naît à l'émission et ne se refait
  // pas, mais sa page relisait le nom de l'entreprise du jour (migration 0265).
  await essai("l'entreprise renommée, la page de la pièce dit le nom de son émission, celui de son PDF ; émise avant la 0265, elle dit celui du jour", async () => {
    const seule = await nouvelle("Jardins Gautier");
    const chez = await devisParti(seule, { nom: "SARL Bâtir Ouest", civilite: "entreprise", adresse: "3 quai des Docks, 44000 Nantes", siret: "552 100 554 00025" });
    const faite = await faireLaFactureDAcompte(seule, await acompteNote(seule, chez.chantierId));
    if (!faite.ok) throw new Error(faite.raison);
    const lien = await preparerLienFactureDAcompte(seule, faite.factureDAcompte.id, "sms");
    if (!lien.ok) throw new Error(lien.raison);
    // Émise par le code d'avant : la même pièce, sans le nom figé.
    const [avant] = await lire<{ id: string }>(
      seule,
      `INSERT INTO factures_d_acompte (entreprise_id, paiement_id, numero, date_emission, devis_numero, client_nom, parts, total_ht, total_tva, total_ttc, pdf_storage_key, pdf_checksum)
       SELECT entreprise_id, $1, 'F-AVANT-0265', date_emission, devis_numero, client_nom, parts, total_ht, total_tva, total_ttc, pdf_storage_key, pdf_checksum
         FROM factures_d_acompte WHERE id = $2 RETURNING id`,
      [await acompteNote(seule, chez.chantierId), faite.factureDAcompte.id]
    );
    const lienAvant = await preparerLienFactureDAcompte(seule, avant!.id, "sms");
    if (!lienAvant.ok) throw new Error(lienAvant.raison);
    const papier = async () => texteDuPdf(new Uint8Array((await pdfFactureDAcompteParJeton(lien.jeton))!.octets));

    assert.ok((await papier()).includes("Jardins Gautier"), "le cas ne mesure rien : le PDF ne porte pas le nom de l'émission");
    await entreprisesRepo.mettreAJourEntreprise(seule, { nom: "Jardins Gautier et Fils" });
    assert.equal((await factureDAcompteParJeton(lien.jeton))?.entrepriseNom, avecSaForme("Jardins Gautier"), "renommée, l'entreprise change le nom que sa pièce émise dit à son client");
    assert.ok(!(await papier()).includes("Jardins Gautier et Fils"), "le PDF né à l'émission s'est refait");
    assert.equal((await factureDAcompteParJeton(lienAvant.jeton))?.entrepriseNom, avecSaForme("Jardins Gautier et Fils"), "émise avant la 0265, la pièce ne dit plus aucun nom");
  });

  await essai("un jeton inconnu, ou celui d'une facture, ne lit rien", async () => {
    assert.equal(await factureDAcompteParJeton("x".repeat(43)), null);
    assert.equal(await pdfFactureDAcompteParJeton(""), null);
  });

  await essai("passé son terme, le lien ne lit plus rien", async () => {
    const dans61Jours = new Date(Date.now() + 61 * 86_400_000);
    assert.equal(await factureDAcompteParJeton(jeton, dans61Jours), null);
    assert.equal(await pdfFactureDAcompteParJeton(jeton, dans61Jours), null);
  });

  await essai("le jeton posé seul n'ouvre que son envoi, aucune autre pièce", async () => {
    const c = await pool.connect();
    try {
      await c.query("BEGIN");
      await c.query("SELECT set_config('app.jeton_envoi', $1, true)", [jeton]);
      const envois = await c.query<{ n: number }>("SELECT count(*)::int AS n FROM envois_factures_d_acompte");
      const pieces = await c.query<{ n: number }>("SELECT count(*)::int AS n FROM factures_d_acompte");
      assert.deepEqual([envois.rows[0]?.n, pieces.rows[0]?.n], [1, 0]);
    } finally {
      await c.query("ROLLBACK");
      c.release();
    }
  });

  console.log("\n=== L'effacement du client ===\n");

  await essai("l'aperçu la dit gardée dix ans", async () => {
    const apercu = await apercuSuppressionClient(ctx, pro.clientId);
    assert.ok(apercu);
    const piece = apercu.pieces.find((p) => p.quoi === "facture-d-acompte");
    assert.ok(piece, `l'aperçu ne la dit pas : ${JSON.stringify(apercu.pieces)}`);
    assert.equal(piece.designation, `n° ${numero}`);
  });

  console.log("\n=== L'archive gardée ===\n");

  await essai("faite deux ans après son acompte, elle retient l'archive dix ans depuis SON jour", async () => {
    const archive = await nouvelle("Atelier archive");
    const p = await devisParti(archive, { nom: "SARL Tardive", civilite: "entreprise", adresse: "2 rue Haute, 44000 Nantes", siret: "552 100 554 00025" });
    const r = await noterAcompteDuChantier(archive, p.chantierId, { date: "2024-03-01", montant: "360.00", moyen: "virement" });
    if (!r.ok) throw new Error(`l'acompte ancien n'a pas été noté : ${r.raison}`);
    const faite = await faireLaFactureDAcompte(archive, r.acomptes.notes[0]!.id, new Date("2026-06-15T10:00:00Z"));
    if (!faite.ok) throw new Error(faite.raison);
    const [e] = await lire<{ e: string | null }>(archive, "SELECT derniere_echeance_de_l_archive($1)::text AS e", [archive.entrepriseId]);
    // L'acompte seul la dirait au 31 décembre 2035 ; sa facture d'acompte de 2026 la porte à 2037.
    assert.equal(e?.e, "2037-12-31");
  });

  // Son choix A du 23 décembre 2026 (`appli/soignee/factures-d-acompte-au-dossier.html`) :
  // la facture d'acompte au dossier, et chez sa comptable comme une facture.
  console.log("\n=== Au dossier, et chez sa comptable ===\n");
  const finExercice = ((new Date().getUTCMonth() + 6) % 12) + 1;
  await entreprisesRepo.mettreAJourEntreprise(ctx, { moisFinExercice: finExercice });
  const [travaux] = await lire<{ numero: string }>(ctx, "SELECT numero_commercial AS numero FROM factures WHERE id = $1", [factureId]);
  assert.ok(travaux?.numero, "la facture des travaux n'a pas de numéro : rien ne la nomme");
  const [cle] = await lire<{ cle: string }>(ctx, "SELECT pdf_storage_key AS cle FROM factures_d_acompte WHERE id = $1", [factureDAcompteId]);
  assert.ok(cle?.cle, "la facture d'acompte n'a pas rangé son PDF : rien à ouvrir");
  const [accesCtx, accesAutre] = [await inviterLeCabinet(ctx), await inviterLeCabinet(autre)];
  const session = await entrer(EMAIL_DU_CABINET);
  const rang = `acompte-${numero}`;

  await essai("le dossier composé la range au registre et à l'onglet Ventes, au 4191, et la facture des travaux la nomme", async () => {
    const r = await composerLeDossier(ctx, { du: AUJOURDHUI, au: AUJOURDHUI, maintenant: new Date() });
    assert.ok(r.ok, `le dossier ne se compose pas : ${!r.ok ? r.raison : ""}`);
    const pdf = serre(await texteDuPdf(r.dossier.pdf));
    assert.ok(pdf.includes(serre(`${numero}`)) && pdf.includes(serre("Facture d'acompte au 4191")), "le registre du PDF ne la dit pas");
    assert.ok(pdf.includes(serre(`Moins l'acompte ${numero}`)), "la facture des travaux ne nomme pas sa facture d'acompte");
    const v = onglet(r.dossier, "Ventes");
    const sienne = v.find((l) => l[0] === numero);
    assert.ok(sienne, `l'onglet Ventes ne la range pas : ${JSON.stringify(v.map((l) => l[0]))}`);
    assert.equal(sienne[colonne(v, "Compte")], "4191");
  });

  await essai("en cours, elle se range parmi les factures, se compte à part, et s'ouvre par sa pièce", async () => {
    const lu = await dossierEnCoursDuClient(session, accesCtx, new Date());
    assert.ok(lu && lu !== "cache");
    assert.ok(lu.facturesDAcompte.some((f) => f.numero === numero), "le dossier en cours ne la lit pas");
    const ventes = rangsDuDossierEnCours(lu).ventes;
    assert.ok(ventes.some((x) => x.ouvre === rang), "sa rangée ne l'offre pas");
    assert.match(situationDeLaRangee("ventes", ventes), /\d+ factures? d'acompte/);
    assert.deepEqual(await pieceDuDossierAuCabinet(session, accesCtx, DOSSIER_EN_COURS, rang, new Date()), { cle: cle.cle });
  });

  await essai("la recherche de l'exercice la trouve par son numéro", async () => {
    // L'exercice du dossier en cours : celui où la recherche le parcourt.
    const lu = await dossierEnCoursDuClient(session, accesCtx, new Date());
    assert.ok(lu && lu !== "cache");
    const toutes = await piecesDeLExercice(session, accesCtx, exerciceDuJour(lu.du, finExercice), new Date());
    for (const q of [numero, numero.slice(-6)]) assert.deepEqual(piecesTrouvees(toutes!, q).map((x) => x.ouvre), [rang], `« ${q} » ne la trouve pas`);
  });

  await essai("un autre client de la même comptable ne la lit pas et ne l'ouvre pas", async () => {
    const lu = await dossierEnCoursDuClient(session, accesAutre, new Date());
    assert.ok(lu && lu !== "cache");
    assert.deepEqual(lu.facturesDAcompte, []);
    assert.equal(await pieceDuDossierAuCabinet(session, accesAutre, DOSSIER_EN_COURS, rang, new Date()), null);
  });

  // Trouvé par la revue : « Nouveau depuis votre passage » ne comptait que les
  // factures et les avoirs émis depuis.
  await essai("« Nouveau depuis votre passage » la compte parmi les pièces ajoutées", async () => {
    const ilYA = (h: number) => new Date(Date.now() - h * 3_600_000);
    assert.deepEqual(await passerChezLeClient(session, accesCtx, ilYA(48)), []);
    assert.deepEqual(await passerChezLeClient(session, accesCtx, ilYA(47)), []);
    const lu = await dossierEnCoursDuClient(session, accesCtx, new Date());
    assert.ok(lu && lu !== "cache");
    assert.ok(lu.facturesDAcompte.length > 0, "aucune facture d'acompte en cours : la mesure ne prouve rien");
    const attendues = lu.facturesDAcompte.length + lu.ventes.length;
    const nouveautes = await passerChezLeClient(session, accesCtx, new Date());
    const enCours = nouveautes?.find((n) => n.genre === "en-cours");
    assert.equal(enCours && "ajoutees" in enCours ? enCours.ajoutees : null, attendues, "une facture d'acompte faite depuis son passage n'est pas « nouvelle »");
  });

  await essai("arrêté, son .zip l'emporte sous Ventes, avec la clé de SON PDF, et elle s'ouvre encore", async () => {
    const dossier = await arreter(ctx, AUJOURDHUI, AUJOURDHUI);
    const zip = await zipPourLeComptable(session, accesCtx, dossier);
    assert.ok(zip, "le .zip ne se lit pas");
    const sien = zip.fichiers.find((f) => f.chemin === `Ventes/facture-d-acompte-${nomSur(numero)}.pdf`);
    assert.equal(sien?.cle, cle.cle, `le .zip ne l'emporte pas : ${zip.fichiers.map((f) => f.chemin).join(", ")}`);
    assert.deepEqual(await pieceDuDossierAuCabinet(session, accesCtx, dossier, rang, new Date()), { cle: cle.cle });
    assert.equal(await zipPourLeComptable(session, accesAutre, dossier), null, "le .zip d'un autre client s'ouvre");
  });

  console.log("\n=== Sur la facture, sans devis : sa A du 28 décembre 2026 ===\n");

  // Sa cliente lui verse 700 € sur une facture née sans devis (« Créer une
  // facture ») : 2 000 HT à 10 % et 500 HT à 20 %, 2 800 TTC.
  const ligneDe = async (factureId: string, taux: string, libelle: string, prix: string) => {
    const r = await ajouterLigneDeFacture(ctx, factureId, taux);
    if (!r.ok) throw new Error(`la ligne est refusée : ${r.raison}`);
    const m = await majLigneDeFacture(ctx, factureId, r.ligne.id, { libelle, quantite: "1", prixUnitaire: prix });
    if (!m.ok) throw new Error(`la ligne ne se remplit pas : ${m.raison}`);
  };
  const compter = async (table: "factures_d_acompte" | "paiements_facture") =>
    (await lire<{ n: number }>(ctx, `SELECT count(*)::int AS n FROM ${table}`))[0]?.n ?? -1;
  const garnier = await clientsRepo.creerClient(ctx, { nom: "Garnier", civilite: "mme", adresse: "4 rue des Tilleuls, 84000 Avignon", telephone: "0698765433" });
  const chezElle = await chantiersRepo.creerChantier(ctx, { nom: "Terrasse Garnier", adresseChantier: "4 rue des Tilleuls, 84000 Avignon", clientId: garnier.id });
  const saFacture = await creerFactureSansDevis(ctx, chezElle.id);
  let numeroSansDevis = "";
  let idSansDevis = "";

  await essai("vide, la facture ne vaut rien : refusée, sans règlement ni numéro", async () => {
    const [pieces, reglements] = [await compter("factures_d_acompte"), await compter("paiements_facture")];
    const r = await noterLAcompteEtFaireSaFacture(ctx, saFacture.id, { montant: "700.00", moyen: "virement" });
    assert.equal(r.ok, false);
    assert.deepEqual([await compter("factures_d_acompte"), await compter("paiements_facture")], [pieces, reglements]);
  });

  await ligneDe(saFacture.id, "10.00", "Pose de la terrasse", "2000.00");
  await ligneDe(saFacture.id, "20.00", "Fourniture des lames", "500.00");

  await essai("sans devis, un particulier : l'acompte et sa facture d'acompte d'un geste, sa TVA lue sur les lignes", async () => {
    const r = await noterLAcompteEtFaireSaFacture(ctx, saFacture.id, { montant: "700.00", moyen: "virement" });
    if (!r.ok) throw new Error(`refusée : ${r.raison}`);
    numeroSansDevis = r.factureDAcompte.numero;
    idSansDevis = r.factureDAcompte.id;
    const [l] = await lire<{ devis: string | null; travaux: string | null; client: string | null; ht: string; tva: string; ttc: string }>(
      ctx,
      `SELECT devis_numero AS devis, travaux, client_nom AS client, total_ht::text AS ht, total_tva::text AS tva, total_ttc::text AS ttc
         FROM factures_d_acompte WHERE id = $1`,
      [idSansDevis]
    );
    // 700 sur 2 800, le quart de chaque taux : 500 + 50 à 10 %, 125 + 25 à 20 %.
    assert.deepEqual([l?.devis, l?.travaux, l?.ht, l?.tva, l?.ttc], [null, "Terrasse Garnier", "625.00", "75.00", "700.00"]);
    assert.match(l?.client ?? "", /Garnier/);
    const reglements = await reglementsRecus(ctx, saFacture.id);
    assert.equal(reglements.length, 1);
    assert.equal(reglements[0]?.montant, "700.00");
    assert.equal(reglements[0]?.factureDAcompteId, idSansDevis, "le règlement ne nomme pas sa facture d'acompte");
  });

  await essai("son papier nomme les travaux, jamais un devis qui n'existe pas", async () => {
    const piece = await pdfDeLaFactureDAcompte(ctx, idSansDevis);
    assert.ok(piece, "le papier ne se lit pas");
    const texte = serre(await texteDuPdf(new Uint8Array(piece.pdf)));
    assert.ok(texte.includes(serre("Acompte sur les travaux : Terrasse Garnier")), `la ligne ne nomme pas les travaux : ${texte.slice(0, 400)}`);
    assert.ok(!texte.includes(serre("sur le devis")), "le papier nomme un devis");
    assert.ok(texte.includes(serre(numeroSansDevis)), "son numéro n'est pas sur le papier");
  });

  // Trouvé par la revue de la batterie commune : sans devis, la pièce n'était
  // éprouvée qu'en montage à la main, jamais lue en base par le dossier, le
  // registre, l'onglet Ventes ni la page de sa comptable. Le devis absent, ce
  // sont ses travaux qui la nomment partout (`objetDeLaFactureDAcompte`).
  // Faite APRÈS l'arrêt du dossier d'aujourd'hui (plus haut) : elle n'y entre
  // pas, elle va au suivant, qui commence demain (`dansLeDossier`).
  await essai("sans devis, faite après l'arrêt du jour, elle va au dossier suivant : au registre et à l'onglet Ventes, au 4191, sous ses travaux", async () => {
    const demain = new Date(Date.now() + 86_400_000);
    const r = await composerLeDossier(ctx, { du: null, au: jourIso(demain), maintenant: demain });
    assert.ok(r.ok, `le dossier ne se compose pas : ${!r.ok ? r.raison : ""}`);
    const pdf = serre(await texteDuPdf(r.dossier.pdf));
    assert.ok(pdf.includes(serre(numeroSansDevis)), "le registre du PDF ne la dit pas");
    const v = onglet(r.dossier, "Ventes");
    const sienne = v.find((l) => l[0] === numeroSansDevis);
    assert.ok(sienne, `l'onglet Ventes ne la range pas : ${JSON.stringify(v.map((l) => l[0]))}`);
    assert.equal(sienne[colonne(v, "Compte")], "4191");
    assert.ok(!sienne.some((c) => /devis/i.test(String(c))), `sa rangée nomme un devis : ${JSON.stringify(sienne)}`);
  });

  await essai("sans devis, sa comptable la lit sous ses travaux, l'ouvre par sa pièce, et un autre client ne la voit pas", async () => {
    const [cleSansDevis] = await lire<{ cle: string }>(ctx, "SELECT pdf_storage_key AS cle FROM factures_d_acompte WHERE id = $1", [idSansDevis]);
    assert.ok(cleSansDevis?.cle, "elle n'a pas rangé son PDF : rien à ouvrir");
    const toutes = await piecesDeLExercice(session, accesCtx, exerciceDuJour(AUJOURDHUI, finExercice), new Date());
    const trouvees = piecesTrouvees(toutes!, numeroSansDevis);
    assert.deepEqual(trouvees.map((x) => x.ouvre), [`acompte-${numeroSansDevis}`], "la recherche de l'exercice ne la trouve pas");
    assert.match(trouvees[0]!.situation ?? "", /Terrasse Garnier/, "sa rangée ne nomme pas ses travaux");
    assert.doesNotMatch(trouvees[0]!.situation ?? "", /devis/i, "sa rangée nomme un devis qui n'existe pas");
    assert.deepEqual(await pieceDuDossierAuCabinet(session, accesCtx, DOSSIER_EN_COURS, `acompte-${numeroSansDevis}`, new Date()), { cle: cleSansDevis.cle });
    const chezLAutre = await piecesDeLExercice(session, accesAutre, exerciceDuJour(AUJOURDHUI, finExercice), new Date());
    assert.deepEqual(piecesTrouvees(chezLAutre ?? [], numeroSansDevis), []);
  });

  await essai("Ma TVA le déclare au jour reçu, sous le numéro de sa facture d'acompte", async () => {
    const releve = await releveTvaCollectee(ctx, AUJOURDHUI, AUJOURDHUI);
    const siennes = releve.lignes.filter((x) => x.numeroCommercial === numeroSansDevis);
    assert.equal(siennes.length, 1, "l'acompte manque au relevé, ou y est deux fois");
    assert.deepEqual([siennes[0]?.motif, siennes[0]?.sansDevis, siennes[0]?.totalTva], ["acompte", true, "75.00"]);
  });

  await essai("un refus ne prend aucun numéro : la suivante suit sans trou", async () => {
    const sansAdresse = await clientsRepo.creerClient(ctx, { nom: "Lebrun", civilite: "mr", telephone: "0698765434" });
    const chezLui = await chantiersRepo.creerChantier(ctx, { nom: "Clôture Lebrun", clientId: sansAdresse.id });
    const saSienne = await creerFactureSansDevis(ctx, chezLui.id);
    await ligneDe(saSienne.id, "20.00", "Clôture", "1000.00");
    const reglements = await compter("paiements_facture");
    const refus = await noterLAcompteEtFaireSaFacture(ctx, saSienne.id, { montant: "300.00", moyen: "especes" });
    assert.equal(refus.ok, false);
    assert.match(refus.ok ? "" : refus.raison, /adresse/);
    assert.equal(await compter("paiements_facture"), reglements, "l'acompte refusé est noté quand même");
    const suivante = await noterLAcompteEtFaireSaFacture(ctx, saFacture.id, { montant: "100.00", moyen: "cheque" });
    if (!suivante.ok) throw new Error(`refusée : ${suivante.raison}`);
    // Le dernier numéro pris avant le refus : celui du brouillon, qui le
    // prend en naissant (`poserLaFactureBrouillon`).
    const avant = saSienne.numeroCommercial;
    assert.equal(Number(suivante.factureDAcompte.numero.slice(-6)), Number(avant.slice(-6)) + 1, `${avant} puis ${suivante.factureDAcompte.numero}`);
  });

  await essai("plus que ce qui reste à recevoir, ou rien : refusé", async () => {
    for (const montant of ["2100.00", "0", ""]) {
      const r = await noterLAcompteEtFaireSaFacture(ctx, saFacture.id, { montant, moyen: "virement" });
      assert.equal(r.ok, false, `${montant} passe`);
    }
  });

  await essai("une autre entreprise ne la fait pas sur cette facture", async () => {
    const r = await noterLAcompteEtFaireSaFacture(autre, saFacture.id, { montant: "100.00", moyen: "virement" });
    assert.equal(r.ok, false);
  });

  await essai("la facture des travaux partie, il n'y en a plus à faire, et Ma TVA ne compte l'acompte qu'une fois", async () => {
    await emettreFacture(ctx, saFacture.id);
    const r = await noterLAcompteEtFaireSaFacture(ctx, saFacture.id, { montant: "100.00", moyen: "virement" });
    assert.equal(r.ok, false);
    const releve = await releveTvaCollectee(ctx, AUJOURDHUI, AUJOURDHUI);
    assert.equal(releve.lignes.filter((x) => x.numeroCommercial === numeroSansDevis).length, 1);
  });

  console.log("\n=== Sans devis, sous « d'abord le taux le plus haut » (la fusion de la méthode des taux) ===\n");

  // 2 000 HT à 10 % et 500 HT à 20 % : 600 TTC à 20 %. 300 versés vont tout à
  // la part à 20 %, comme l'acompte d'un devis sous ce réglage.
  await essai("sans devis, sous ce réglage : la part à 20 % d'abord, sa pièce la nomme, et Ma TVA dit pourquoi", async () => {
    await reglerMethodeDesTaux(ctx, "taux_haut");
    try {
      const rouxel = await clientsRepo.creerClient(ctx, { nom: "Rouxel", civilite: "mr", adresse: "9 rue du Port, 56000 Vannes", telephone: "0698765434" });
      const chezLui = await chantiersRepo.creerChantier(ctx, { nom: "Terrasse Rouxel", adresseChantier: "9 rue du Port, 56000 Vannes", clientId: rouxel.id });
      const f = await creerFactureSansDevis(ctx, chezLui.id);
      await ligneDe(f.id, "10.00", "Pose de la terrasse", "2000.00");
      await ligneDe(f.id, "20.00", "Fourniture des lames", "500.00");
      const r = await noterLAcompteEtFaireSaFacture(ctx, f.id, { montant: "300.00", moyen: "virement" });
      if (!r.ok) throw new Error(`refusée : ${r.raison}`);
      const [l] = await lire<{ ht: string; tva: string; methode: string | null; devis: string | null; piece: string | null }>(
        ctx,
        `SELECT fa.total_ht::text AS ht, fa.total_tva::text AS tva, p.tva_de_l_acompte->>'methode' AS methode,
                p.tva_de_l_acompte->>'devis' AS devis, p.tva_de_l_acompte->>'factureDAcompte' AS piece
           FROM factures_d_acompte fa JOIN paiements_facture p ON p.id = fa.paiement_id WHERE fa.id = $1`,
        [r.factureDAcompte.id]
      );
      assert.deepEqual([l?.ht, l?.tva, l?.methode, l?.devis, l?.piece], ["250.00", "50.00", "taux_haut", null, r.factureDAcompte.numero]);
      const piece = await pdfDeLaFactureDAcompte(ctx, r.factureDAcompte.id);
      assert.ok(piece, "le papier ne se lit pas");
      const texte = serre(await texteDuPdf(new Uint8Array(piece.pdf)));
      assert.ok(texte.includes(serre("Acompte sur la part à 20 % des travaux : Terrasse Rouxel")), `la ligne ne nomme pas la part : ${texte.slice(0, 400)}`);
      const releve = await releveTvaCollectee(ctx, AUJOURDHUI, AUJOURDHUI);
      const sienne = releve.lignes.find((x) => x.numeroCommercial === r.factureDAcompte.numero);
      assert.equal(serre(sienne?.pourquoi ?? ""), serre("Il va à la part à 20 % de la facture (600,00 €), payée en premier."));
    } finally {
      await reglerMethodeDesTaux(ctx, "proportion");
    }
  });

  await pool.end();
  console.log(`\n${echecs === 0 ? "✅" : "❌"} La facture d'acompte, en base — ${echecs} échec(s).`);
  if (echecs > 0) process.exit(1);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end();
  process.exit(1);
});
