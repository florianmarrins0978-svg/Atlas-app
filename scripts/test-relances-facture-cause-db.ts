import assert from "node:assert";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { eq } from "drizzle-orm";
import { pool } from "../src/server/db/client";
import { withEntreprise } from "../src/server/db/with-entreprise";
import { sousLEntreprise } from "../src/server/db/chaque-entreprise";
import { entreprises, facturesAtlas, facturesAtlasEnAttente, relancesFacturesAtlas } from "../src/server/db/schema";
import { _reinitialiserEnvPourTests } from "../src/server/env";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import { enregistrerLAbonnement } from "../src/server/repositories/abonnements";
import {
  emettreLaFactureDAbonnement,
  faireAvancerLesFacturesCause,
  lesFacturesCause,
  nombreDeFacturesCauseEnAttente,
  pdfDeLaFactureCause,
} from "../src/server/repositories/factures-atlas";
import type { FacturePayeeLue } from "../src/server/paiement/stripe";
import { AccesEditeurRefuseError } from "../src/server/editeur";
import { jourIso } from "../src/lib/jour";
import { ajouterJours } from "../src/lib/disponibilites";
import { logger } from "../src/server/logger";
import { nettoyerBase } from "./_test-db";
import { POST as reveilDeLHeure } from "../src/app/api/cron/notifications/route";

// ═══════════════════════════════════════════════════════════════════════════
// LES RELANCES DE LA FACTURE CAUSE ET L'ÉCRAN DE L'ÉDITEUR, EN BASE — sous
// `atlas_app`, donc sous RLS (sa réponse du 28 décembre 2026, « Je choisis à
// et à », la A de `appli/soignee/factures-cause.html`).
// ═══════════════════════════════════════════════════════════════════════════
//
// Ce qui ne se voit qu'en base : une relance qui ne part qu'une fois par
// palier, une relance qui n'est pas partie et qui se refait, aucune relance à
// un compte qui ne peut plus écrire Mon entreprise, le registre qui la bloque
// dit une seule fois, et l'éditeur qui lit les factures de tous les abonnés
// sans qu'aucun abonné lise celles d'un autre.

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

const SECRET_DU_REVEIL = "secret-du-reveil-de-la-suite-0123456789";
const SITE = "https://cause.exemple";

function vendeur(complet: boolean) {
  process.env.ATLAS_VENDEUR_NOM = "Cause";
  process.env.ATLAS_VENDEUR_ADRESSE = "10 rue Denfert Rochereau 78200 Mantes-la-Jolie";
  process.env.ATLAS_VENDEUR_SIRET = complet ? "13302703700018" : "";
  process.env.ATLAS_VENDEUR_TVA = "FR37133027037";
  process.env.CRON_SECRET = SECRET_DU_REVEIL;
  process.env.ATLAS_URL_PUBLIQUE = SITE;
  _reinitialiserEnvPourTests();
}

/** Un abonné et son patron, saluable par son prénom ou non. */
async function abonne(suffixe: string, identite: { adresse?: string; siret?: string }, prenom: string | null = null) {
  const email = `rfc-${suffixe}-${Date.now()}@t.test`;
  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise({ nom: `Jardins ${suffixe}`, ...identite }, { email });
  if (prenom) await pool.query("UPDATE users SET prenom = $1 WHERE id = $2", [prenom, utilisateurId]);
  const ctx = { utilisateurId, entrepriseId: entreprise.id };
  await enregistrerLAbonnement(ctx, {
    formule: "artisan",
    modules: [],
    periodicite: "mensuelle",
    statut: "actif",
    periodeFin: new Date(Date.now() + 30 * 86_400_000),
    annulationDemandee: false,
    clientPrestataire: `cus_${suffixe}`,
    abonnementPrestataire: `sub_rfc_${suffixe}`,
    changementPrevu: false,
    essaiJusquAu: null,
  });
  return { ...ctx, email, abonnement: `sub_rfc_${suffixe}` };
}

const paiement = (facture: string, abonnement: string, payeeLe: string): FacturePayeeLue => ({
  facturePrestataire: facture,
  abonnementPrestataire: abonnement,
  htCentimes: 3900,
  tvaCentimes: 780,
  ttcCentimes: 4680,
  payeeLe,
  periodeDebut: payeeLe,
  periodeFin: payeeLe,
});

const reveiller = () =>
  reveilDeLHeure(new Request("http://atlas.local/api/cron/notifications", { method: "POST", headers: { "x-cron-secret": SECRET_DU_REVEIL } }));

/** Les e-mails que le service « dev » écrit au journal, au lieu de les envoyer. */
type Parti = { a: string; objet: string; texte: string };
const partis: Parti[] = [];
const avertir = logger.warn;
logger.warn = (message, donnees) => {
  if (message.startsWith("Courriel NON envoyé")) partis.push(donnees as Parti);
};

async function sesRelances(ctx: { utilisateurId: string; entrepriseId: string }) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx.select({ cle: relancesFacturesAtlas.cle, jour: relancesFacturesAtlas.envoyeeLe }).from(relancesFacturesAtlas).orderBy(relancesFacturesAtlas.envoyeeLe)
  );
}

const plusDesJours = (jour: string, n: number) => jourIso(ajouterJours(new Date(`${jour}T12:00:00Z`), n));

async function main() {
  await nettoyerBase();
  vendeur(true);

  // Le faux registre des entreprises (`test-factures-atlas-db.ts`).
  const connus = new Set<string>();
  const fermes = new Set<string>();
  const registre = createServer((req, res) => {
    const q = new URL(req.url ?? "/", "http://x").searchParams.get("q") ?? "";
    const etablissement = (etat: string) => ({ siret: q, adresse: "4 ALLEE DES SAULES 44400 REZE", etat_administratif: etat });
    const corps =
      connus.has(q) || fermes.has(q)
        ? { results: [{ siren: q.slice(0, 9), nom_complet: "JARDINS", statut_diffusion: "O", siege: etablissement(fermes.has(q) ? "F" : "A"), matching_etablissements: [] }] }
        : { results: [], total_results: 0 };
    res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(corps));
  });
  await new Promise<void>((ok) => registre.listen(0, "127.0.0.1", ok));
  process.env.REGISTRE_ENTREPRISES_BASE = `http://127.0.0.1:${(registre.address() as AddressInfo).port}`;

  // ─── LES PALIERS : TROIS JOURS, UNE SEMAINE, PUIS CHAQUE MOIS ────────────
  const s = await abonne("s", { adresse: "12 rue des Lilas 33700 Mérignac" }, "Lucien");
  await emettreLaFactureDAbonnement(paiement("in_s1", s.abonnement, "2026-12-06"));

  await test("payée le 6 décembre sans SIRET : rien le 8", async () => {
    partis.length = 0;
    assert.deepEqual(await faireAvancerLesFacturesCause("2026-12-08"), { parties: 0, relances: 0 });
    assert.equal(partis.length, 0);
  });

  await test("le 9, la relance de la planche part à son patron, saluée par son prénom", async () => {
    partis.length = 0;
    assert.deepEqual(await faireAvancerLesFacturesCause("2026-12-09"), { parties: 0, relances: 1 });
    assert.equal(partis.length, 1);
    assert.equal(partis[0].a, s.email);
    assert.equal(partis[0].objet, "Votre facture Cause attend votre SIRET");
    assert.equal(
      partis[0].texte,
      `Bonjour Lucien,\n\nVotre abonnement Cause du 6 décembre est payé. Sa facture attend votre SIRET pour partir.\n\nOuvrir Mon entreprise : ${SITE}/reglages/identite\n\nFlorian, pour Cause`
    );
  });

  await test("un second réveil le même jour, ou le 15, n'envoie rien ; le 16, la deuxième", async () => {
    partis.length = 0;
    assert.equal((await faireAvancerLesFacturesCause("2026-12-09")).relances, 0);
    assert.equal((await faireAvancerLesFacturesCause("2026-12-15")).relances, 0);
    assert.equal((await faireAvancerLesFacturesCause("2026-12-16")).relances, 1);
    assert.equal(partis.length, 1);
    assert.deepEqual((await sesRelances(s)).map((r) => r.jour), ["2026-12-09", "2026-12-16"]);
  });

  await test("un réveil manqué jusqu'au 10 février : une seule relance, celle du 6 février", async () => {
    partis.length = 0;
    assert.equal((await faireAvancerLesFacturesCause("2027-02-10")).relances, 1);
    assert.equal(partis.length, 1);
    assert.equal((await sesRelances(s)).at(-1)?.cle, "manque:2027-02-06");
  });

  await test("un autre abonné ne lit pas ses relances", async () => {
    const t = await abonne("t", { adresse: "1 rue Basse 44000 Nantes", siret: "73282932000074" });
    assert.equal((await sesRelances(t)).length, 0);
  });

  // ─── UN E-MAIL QUI N'EST PAS PARTI SE REFAIT ─────────────────────────────
  await test("Brevo refuse : la relance ne se note pas, et l'heure suivante la refait", async () => {
    const r = await abonne("r", { siret: "73282932000074" });
    await emettreLaFactureDAbonnement(paiement("in_r1", r.abonnement, "2026-12-01"));
    process.env.COURRIEL_PROVIDER = "brevo";
    process.env.BREVO_API_KEY = "cle-de-la-suite";
    process.env.COURRIEL_EXPEDITEUR = "contact@cause.exemple";
    _reinitialiserEnvPourTests();
    const vrai = globalThis.fetch;
    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) =>
      String(url).includes("brevo.com") ? new Response("refusé", { status: 500 }) : vrai(url, init)) as typeof fetch;
    try {
      assert.equal((await faireAvancerLesFacturesCause("2026-12-04")).relances, 0);
      assert.equal((await sesRelances(r)).length, 0, "une relance que personne n'a reçue est notée partie");
    } finally {
      globalThis.fetch = vrai;
      delete process.env.COURRIEL_PROVIDER;
      delete process.env.BREVO_API_KEY;
      delete process.env.COURRIEL_EXPEDITEUR;
      _reinitialiserEnvPourTests();
    }
    partis.length = 0;
    assert.equal((await faireAvancerLesFacturesCause("2026-12-04")).relances, 1);
    assert.equal(partis[0]?.objet, "Votre facture Cause attend votre adresse");
    assert.match(partis[0]?.texte ?? "", /^Bonjour,\n/);
  });

  // ─── UN COMPTE QUI NE PEUT PLUS ÉCRIRE N'EST PAS RELANCÉ ─────────────────
  await test("son compte fermé : aucune relance, la facture attend", async () => {
    const f = await abonne("f", { adresse: "3 rue du Port 17000 La Rochelle" });
    await emettreLaFactureDAbonnement(paiement("in_f1", f.abonnement, "2026-12-01"));
    const hier = new Date(Date.now() - 86_400_000);
    await sousLEntreprise(f.entrepriseId, (tx) =>
      tx.update(entreprises).set({ fermetureDemandeeLe: hier, fermetureLe: hier }).where(eq(entreprises.id, f.entrepriseId))
    );
    partis.length = 0;
    await faireAvancerLesFacturesCause("2026-12-04");
    assert.equal(partis.filter((p) => p.a === f.email).length, 0, "un compte fermé reçoit une relance qu'il ne peut pas suivre");
    assert.equal((await sesRelances(f)).length, 0);
  });

  // ─── RIEN NE MANQUE PLUS : ELLE PART AU RÉVEIL ───────────────────────────
  await test("l'identité de Cause complétée après coup : la file part à l'heure, sans un geste de l'artisan", async () => {
    vendeur(false);
    const c = await abonne("c", { adresse: "5 rue Neuve 69000 Lyon", siret: "73282932000074" });
    await withEntreprise(c.utilisateurId, c.entrepriseId, (tx) => tx.update(entreprises).set({ siretAConfirmer: false }).where(eq(entreprises.id, c.entrepriseId)));
    assert.equal(await emettreLaFactureDAbonnement(paiement("in_c1", c.abonnement, "2026-12-20")), "en-attente");
    vendeur(true);
    const r = await faireAvancerLesFacturesCause("2026-12-21");
    assert.ok(r.parties >= 1, `rien n'est parti : ${JSON.stringify(r)}`);
    const siennes = await withEntreprise(c.utilisateurId, c.entrepriseId, (tx) => tx.select({ id: facturesAtlas.id }).from(facturesAtlas));
    assert.equal(siennes.length, 1);
    const file = await withEntreprise(c.utilisateurId, c.entrepriseId, (tx) => tx.select({ id: facturesAtlasEnAttente.id }).from(facturesAtlasEnAttente));
    assert.equal(file.length, 0);
  });

  // Revue du neuvième temps, trouvaille 1 : la facture Cause est l'acte de
  // Cause, comme au paiement (`emettreLaFactureDAbonnement`, qui ne regarde pas
  // la lecture seule de l'artisan). Partie sous son compte à lui, elle échouait
  // chaque heure pour un compte fermé, et l'écran disait « Part dans l'heure ».
  await test("un compte fermé dont plus rien ne manque : sa facture part quand même au réveil", async () => {
    vendeur(false);
    const k = await abonne("k", { adresse: "8 rue Haute 85000 La Roche", siret: "73282932000074" });
    await withEntreprise(k.utilisateurId, k.entrepriseId, (tx) => tx.update(entreprises).set({ siretAConfirmer: false }).where(eq(entreprises.id, k.entrepriseId)));
    assert.equal(await emettreLaFactureDAbonnement(paiement("in_k1", k.abonnement, "2026-12-20")), "en-attente");
    const hier = new Date(Date.now() - 86_400_000);
    await sousLEntreprise(k.entrepriseId, (tx) =>
      tx.update(entreprises).set({ fermetureDemandeeLe: hier, fermetureLe: hier }).where(eq(entreprises.id, k.entrepriseId))
    );
    vendeur(true);
    const pannes: string[] = [];
    const ecrire = logger.error;
    logger.error = (message) => void pannes.push(message);
    try {
      await faireAvancerLesFacturesCause("2026-12-21");
    } finally {
      logger.error = ecrire;
    }
    const siennes = await sousLEntreprise(k.entrepriseId, (tx) => tx.select({ id: facturesAtlas.id }).from(facturesAtlas).where(eq(facturesAtlas.entrepriseId, k.entrepriseId)));
    assert.equal(siennes.length, 1, `la facture d'un compte fermé n'est pas partie : ${pannes.join(" | ")}`);
    assert.deepEqual(pannes, []);
  });

  // ─── LE REGISTRE QUI LA BLOQUE, PAR LE RÉVEIL DE L'HEURE ─────────────────
  const aujourdHui = jourIso(new Date());
  const g = await abonne("g", { adresse: "4 allée des Saules 44400 Rezé" }, "Paul");
  await emettreLaFactureDAbonnement(paiement("in_g1", g.abonnement, aujourdHui));
  await entreprisesRepo.mettreAJourEntreprise(g, { siret: "73282932000074" });

  await test("le registre ne connaît pas son SIRET : le réveil le lui dit, une fois", async () => {
    partis.length = 0;
    assert.equal((await reveiller()).status, 200);
    const siens = partis.filter((p) => p.a === g.email);
    assert.equal(siens.length, 1, `${siens.length} e-mail(s) à l'abonné`);
    assert.equal(siens[0].objet, "Le registre ne connaît pas votre SIRET");
    assert.match(siens[0].texte, /^Bonjour Paul,\n\nLe registre des entreprises ne connaît pas le SIRET 732 829 320 00074\. Votre facture Cause l'attend\./);
    // Le registre redit « inconnu » à chaque heure : c'est la clé unique de la
    // relance qui retient le second e-mail, et sans un mot au journal (rien
    // n'est en panne).
    partis.length = 0;
    const pannes: string[] = [];
    const ecrire = logger.error;
    logger.error = (message) => void pannes.push(message);
    try {
      assert.equal((await reveiller()).status, 200);
    } finally {
      logger.error = ecrire;
    }
    assert.equal(partis.filter((p) => p.a === g.email).length, 0, "le même SIRET inconnu se redit à chaque heure");
    assert.deepEqual(pannes, [], "le second réveil se dit comme une panne");
  });

  await test("le registre le dit fermé : un autre e-mail, une fois", async () => {
    fermes.add("73282932000074");
    partis.length = 0;
    assert.equal((await reveiller()).status, 200);
    const siens = partis.filter((p) => p.a === g.email);
    assert.deepEqual(siens.map((p) => p.objet), ["Le registre dit votre SIRET fermé"]);
    fermes.delete("73282932000074");
  });

  await test("le réveil de l'heure relance au troisième jour, par la porte d'entrée", async () => {
    const h = await abonne("h", { siret: "73282932000074" }, "Inès");
    await withEntreprise(h.utilisateurId, h.entrepriseId, (tx) => tx.update(entreprises).set({ siretAConfirmer: false }).where(eq(entreprises.id, h.entrepriseId)));
    await emettreLaFactureDAbonnement(paiement("in_h1", h.abonnement, plusDesJours(aujourdHui, -3)));
    partis.length = 0;
    assert.equal((await reveiller()).status, 200);
    const siens = partis.filter((p) => p.a === h.email);
    assert.deepEqual(siens.map((p) => p.objet), ["Votre facture Cause attend votre adresse"]);
  });

  // ─── L'ÉDITEUR LIT CELLES DE TOUS, ET LUI SEUL ───────────────────────────
  const editeur = await abonne("editeur", { adresse: "10 rue Denfert Rochereau 78200 Mantes-la-Jolie", siret: "13302703700018" });
  process.env.ATLAS_EDITEUR_EMAIL = editeur.email;

  await test("un abonné qui n'est pas l'éditeur : refusé, avant toute lecture", async () => {
    await assert.rejects(lesFacturesCause(s), AccesEditeurRefuseError);
    await assert.rejects(nombreDeFacturesCauseEnAttente(s), AccesEditeurRefuseError);
    await assert.rejects(pdfDeLaFactureCause(s, "00000000-0000-0000-0000-000000000000"), AccesEditeurRefuseError);
  });

  await test("l'éditeur voit ce qui attend chez chacun, et ce qui l'en retient", async () => {
    const { enAttente } = await lesFacturesCause(editeur, "2026-12-28");
    const parAbonne = new Map(enAttente.map((f) => [f.abonne, f]));
    assert.deepEqual(parAbonne.get("Jardins s")?.retenue, ["siret"]);
    // Le jour où l'e-mail est parti, que l'écran dit : le 10 février, réveil
    // manqué, pas le 6 du palier.
    assert.deepEqual(parAbonne.get("Jardins s")?.relancesLe.sort(), ["2026-12-09", "2026-12-16", "2027-02-10"]);
    assert.deepEqual(parAbonne.get("Jardins g")?.retenue, ["siret-registre"]);
    // Revue du neuvième temps, trouvaille 6 : le registre l'a dit inconnu, puis
    // fermé ; l'écran le dit, plutôt qu'« Attend le registre ».
    assert.equal(parAbonne.get("Jardins g")?.registre, "ferme");
    assert.equal(parAbonne.get("Jardins s")?.registre, null);
    assert.equal(parAbonne.get("Jardins c"), undefined, "une facture partie reste dans l'onglet des attentes");
    assert.equal(await nombreDeFacturesCauseEnAttente(editeur), enAttente.length);
    assert.ok(enAttente.length >= 5, `${enAttente.length} attentes lues : l'éditeur ne voit pas celles des autres`);
  });

  await test("l'éditeur ouvre le PDF d'une facture partie chez un autre ; un identifiant inconnu ou mal formé ne rend rien", async () => {
    const { emises } = await lesFacturesCause(editeur);
    const deC = emises.find((f) => f.abonne === "Jardins c");
    assert.ok(deC, "la facture partie de Jardins c manque à l'éditeur");
    const pdf = await pdfDeLaFactureCause(editeur, deC.id);
    assert.equal(pdf?.numero, deC.numero);
    assert.equal(pdf?.pdf.subarray(0, 5).toString(), "%PDF-");
    assert.equal(await pdfDeLaFactureCause(editeur, "00000000-0000-0000-0000-000000000000"), null);
    assert.equal(await pdfDeLaFactureCause(editeur, "pas-un-identifiant"), null);
  });

  registre.close();
  logger.warn = avertir;
  console.log(`\n${failed === 0 ? "✅" : "❌"} Relances de la facture Cause et écran de l'éditeur : ${passed} réussi(s), ${failed} échec(s).`);
  await pool.end();
  if (failed > 0) process.exit(1);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end();
  process.exit(1);
});
