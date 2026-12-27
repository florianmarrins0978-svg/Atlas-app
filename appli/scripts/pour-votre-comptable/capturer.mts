// Les VRAIS écrans de la page du site « Pour votre comptable »
// (`appli/vente/pour-votre-comptable.html`), sa demande du 27 décembre 2026 :
// « des images détaillées et simples ». Le site ne montre que des captures de
// l'appli (en-tête de `appli/vente/index.html`) : on joue donc le geste dans
// l'appli, sur un compte d'essai, et l'on photographie l'écran.
//
// **Toutes les images de la page sortent de cette seule entreprise**, Les
// Jardins de Valmorin : une capture prise ailleurs (les `images/nov-*` des
// autres pages) disait une autre TVA de novembre que son dossier. Novembre :
// la facture de M. Lemaire, l'acompte de la SCI du Moulin et sa facture
// d'acompte (la loi la veut pour un client professionnel, pas pour un
// particulier : `src/lib/facture-d-acompte.ts`), les tickets ; il est arrêté. Décembre est le dossier en cours, avec ce qui
// attend. Élagage Moreau tient sans banque, avec ses tickets et ses règlements
// notés ; Paysages du Coteau n'a encore rien. Les trois invitent le même
// cabinet, pour que sa liste « Vos clients » montre ce qu'elle est.
//
// Le cabinet se reconnaît à son adresse : sur une base déjà passée par ce
// script, sa liste « Vos clients » compterait les artisans des fois d'avant.
// Une base d'essai vide d'abord (`nettoyerBase`, `scripts/_test-db.ts`).
// Il faut `pdftoppm` et `pdftotext` (poppler) pour les morceaux de PDF. Usage,
// avec l'adresse du serveur de son atelier (`scripts/_atelier.ts`) :
//   ATLAS_ADRESSE=… DATABASE_URL=… DATABASE_ADMIN_URL=… AUTH_SECRET=… \
//     npx tsx appli/scripts/pour-votre-comptable/capturer.mts appli/vente/images
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { hash } from "bcryptjs";
import { sql } from "drizzle-orm";
import { Client } from "pg";
import type { Page } from "playwright";
import * as entreprisesRepo from "../../../src/server/repositories/entreprises";
import * as chantiersRepo from "../../../src/server/repositories/chantiers";
import * as clientsRepo from "../../../src/server/repositories/clients";
import * as devisRepo from "../../../src/server/repositories/devis";
import * as prixRepo from "../../../src/server/repositories/lignes-prix";
import { emettreFacture, terminerChantier } from "../../../src/server/repositories/factures";
import { faireLaFactureDAcompte } from "../../../src/server/repositories/factures-d-acompte";
import { noterAcompteDuChantier, noterPaiement } from "../../../src/server/repositories/paiements-facture";
import { creerAchatTva } from "../../../src/server/repositories/achats-tva";
import { ajouterMouvements, confirmerLaLigneRecue, enregistrerLiaison, marquerBanqueLue, relierLaRemise } from "../../../src/server/repositories/banque";
import { relierTicket, marquerTicketPerdu, poserCategorie, poserMotif } from "../../../src/server/repositories/pour-mon-comptable";
import { arreterLeDossier } from "../../../src/server/dossier-comptable";
import { listerDossiers } from "../../../src/server/repositories/dossiers-comptables";
import { accesDeLEntreprise, demanderUnCodeComptable, entrerAvecLeCode, inviterUnComptable } from "../../../src/server/repositories/acces-comptables";
import { empreinteDuCode } from "../../../src/server/empreinte-du-code";
import { COOKIE_COMPTABLE } from "../../../src/server/session-comptable";
import { getEnv } from "../../../src/server/env";
import { db, pool } from "../../../src/server/db/client";
import { enregistrerObjet, lireObjet } from "../../../src/server/storage";
import { lancer, BASE } from "../../../scripts/planche-figee/figer.mjs";

type Ctx = { utilisateurId: string; entrepriseId: string };
const S = process.argv[2]!;
mkdirSync(S, { recursive: true });
const marque = Date.now();
// Une adresse réservée aux exemples (RFC 2606) : elle se lit sur deux captures.
const cabinet = "claire.martin@example.org";
const fait = (r: { ok: boolean; raison?: string }, quoi: string) => {
  if (!r.ok) throw new Error(`${quoi} : ${r.raison}`);
};

// ─── Les trois entreprises, et leur mot de passe pour entrer comme le patron ───
const creer = async (nom: string, email: string, champs: { siret?: string; adresse?: string } = {}) => {
  const { utilisateurId, entreprise } = await entreprisesRepo.creerEntreprise({ nom, ...champs }, { email });
  return { email, ctx: { utilisateurId, entrepriseId: entreprise.id } satisfies Ctx };
};
const valmorin = await creer("Les Jardins de Valmorin", `planche-site-compta-${marque}@cause.test`, { siret: "84120739500027", adresse: "4 chemin des Saules, Valmorin" });
const moreau = await creer("Élagage Moreau", `planche-site-moreau-${marque}@cause.test`);
const coteau = await creer("Paysages du Coteau", `planche-site-coteau-${marque}@cause.test`);
const ctx = valmorin.ctx;
// Trente pour cent à la signature, comme ses conditions le proposent d'office
// (`scripts/_facture-d-acompte.ts`).
await entreprisesRepo.mettreAJourEntreprise(ctx, { conditions: { acomptePourcent: "30" } });
const motDePasse = `planche-${marque}`;
const proprietaire = new Client({ connectionString: process.env.DATABASE_ADMIN_URL });
await proprietaire.connect();
for (const e of [valmorin, moreau, coteau]) {
  await proprietaire.query("UPDATE users SET password_hash = $1 WHERE id = $2", [await hash(motDePasse, 4), e.ctx.utilisateurId]);
}

// ─── Le navigateur : 390 × 664, trois fois plus fin, comme les autres images du site ───
const nav = await lancer();
const atelierPdf = mkdtempSync(join(tmpdir(), "pour-votre-comptable-"));
/** Monte l'élément à `haut` pixels sous le bord de l'écran, comme un doigt l'aurait fait glisser. */
const amener = async (page: Page, repere: string, haut = 72) => {
  await page.locator(repere).first().evaluate((el, h) => window.scrollBy(0, el.getBoundingClientRect().top - h), haut);
  await page.waitForTimeout(700);
};
const nouveau = async () => {
  const c = await nav.newContext({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 3 });
  return { contexte: c, page: await c.newPage() };
};
const accepter = async (page: Page, adresse: string) => {
  for (let essai = 0; essai < 3 && /documents-legaux|bienvenue/.test(page.url()); essai++) {
    const cases = page.locator('input[type="checkbox"]');
    for (let i = 0; i < (await cases.count()); i++) await cases.nth(i).check();
    await page.getByRole("button", { name: /^accepter$|continuer|j'accepte|commencer/i }).click();
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(800);
    await page.goto(`${BASE}${adresse}`, { waitUntil: "networkidle", timeout: 180_000 });
  }
};
// La pastille du serveur de développement n'est pas l'appli : elle part de la photo.
const sansPastille = (page: Page) => page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
const ouvrir = async (page: Page, adresse: string, repere: string) => {
  await page.goto(`${BASE}${adresse}`, { waitUntil: "networkidle", timeout: 180_000 });
  await accepter(page, adresse);
  await sansPastille(page);
  await page.locator(repere).first().waitFor({ timeout: 90_000 }).catch(async (e: unknown) => {
    throw new Error(`${adresse} n'est pas venu : arrêté sur ${page.url()}, « ${(await page.innerText("body")).slice(0, 300)} »`, { cause: e });
  });
  await page.waitForTimeout(1200);
};
const prendre = async (page: Page, nom: string) => {
  await sansPastille(page);
  await page.screenshot({ path: `${S}/compta-${nom}.jpg`, type: "jpeg", quality: 86 });
  console.log(`  ${nom} : ${page.url()}`);
};
const entrer = async (email: string) => {
  const { page } = await nouveau();
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', motDePasse);
  await page.click('button[type="submit"]');
  await page.waitForURL((u: URL) => !u.pathname.startsWith("/login"), { timeout: 90_000 });
  await page.waitForLoadState("networkidle");
  await accepter(page, "/");
  return page;
};
/** Une page d'un PDF de l'appli, en JPEG, rognée à `haut` pixels depuis le haut. */
const pageDuPdf = async (pdf: Buffer, nom: string, page: number, points: number, haut: number | null) => {
  const fichier = join(atelierPdf, `${nom}.pdf`);
  writeFileSync(fichier, pdf);
  execFileSync("pdftoppm", ["-r", String(points), "-png", "-f", String(page), "-l", String(page), "-singlefile", fichier, join(atelierPdf, nom)]);
  const image = sharp(join(atelierPdf, `${nom}.png`));
  const { width } = await image.metadata();
  await (haut ? image.extract({ left: 0, top: 0, width: width!, height: haut }) : image).jpeg({ quality: 86 }).toFile(`${S}/compta-${nom}.jpg`);
  return fichier;
};
const pdfDe = async (page: Page, adresse: string) => {
  const r = await page.request.get(`${BASE}${adresse}`);
  if (r.status() !== 200 || r.headers()["content-type"] !== "application/pdf") throw new Error(`${adresse} : ${r.status()} ${r.headers()["content-type"]}`);
  return Buffer.from(await r.body());
};

try {
  // ─── Les tickets, tels qu'ils sont sur le papier, photographiés ───
  const atelier = await nav.newPage({ viewport: { width: 280, height: 330 }, deviceScaleFactor: 2 });
  const photographier = async (c: Ctx, lignes: readonly (readonly [string, string | null])[]) => {
    await atelier.setContent(
      `<body style="margin:0;background:#8d8577;display:grid;place-items:center;height:330px"><div style="width:228px;background:#fbfaf6;padding:14px 16px;font:13px/1.45 ui-monospace,Consolas,monospace;color:#26241f;transform:rotate(-1.2deg);box-shadow:0 6px 18px rgba(0,0,0,.35)">${lignes
        .map(([g, d], i) => `<div style="display:flex;justify-content:${d ? "space-between" : "center"};min-height:8px;${i === 0 || g.startsWith("TOTAL") ? "font-weight:700;font-size:15px" : ""}"><span>${g}</span>${d ? `<span>${d}</span>` : ""}</div>`)
        .join("")}</div></body>`
    );
    return (await enregistrerObjet(`entreprises/${c.entrepriseId}/tickets`, await atelier.screenshot({ type: "png" }), ".png", "image/png")).storageKey;
  };
  const ticket = (c: Ctx, nom: string, quand: string, ht: string, tva: string, ttc: string) =>
    photographier(c, [[nom, null], [quand, null], ["", null], ["Total HT", ht], ["TVA 20 %", tva], ["TOTAL TTC", `${ttc} €`], ["Carte bancaire", `${ttc} €`]]);
  const achat = async (c: Ctx, dateAchat: string, fournisseur: string, totalTtc: number, tvaTicket: number, nature: "materiel" | "carburant", photoCle: string) =>
    (await creerAchatTva(c, { dateAchat, fournisseur, totalTtc, tauxTva: 20, tvaTicket, nature, vehicule: nature === "carburant" ? "utilitaire" : null, saisie: "scan", photoCle, moyenPaiement: "carte" })).id;

  // ─── Les ventes ───
  type Ligne = [libelle: string, quantite: string, unite: string, prixUnitaire: string];
  /** Un devis parti, avec ses lignes chiffrées ; `acompte` lui pose son acompte à la signature. */
  const devisParti = async (c: Ctx, client: { nom: string; adresse: string; civilite: "mr" | "entreprise" }, nomChantier: string, lignes: Ligne[], acompte = false) => {
    const sien = await clientsRepo.creerClient(c, { ...client, telephone: "0639981234" });
    const chantier = await chantiersRepo.creerChantier(c, { nom: nomChantier, adresseChantier: client.adresse, clientId: sien.id });
    for (const [libelle, quantite, unite, prixUnitaire] of lignes) {
      const montant = (Number(quantite) * Number(prixUnitaire)).toFixed(2);
      await prixRepo.ajouterLignePrix(c, chantier.id, libelle, montant, { quantite, prixUnitaire, unite, tauxTva: "20.00" });
    }
    const brouillon = await devisRepo.getOuCreerDevisBrouillon(c, chantier.id);
    if (acompte) fait(await devisRepo.poserAcompteSuivant(c, brouillon.id), `L'acompte de ${nomChantier}`);
    await devisRepo.envoyerDevis(c, brouillon.id);
    return chantier.id;
  };
  const facturer = async (c: Ctx, chantierId: string, quand: Date) => {
    const facture = await terminerChantier(c, chantierId, quand);
    await emettreFacture(c, facture.id, quand);
    return facture;
  };
  // Les lignes de la facture F2026-000001 des autres pages du site (`images/nov-facture.jpg`).
  const lemaire = await facturer(
    ctx,
    await devisParti(ctx, { nom: "Lemaire", adresse: "12 allée des Charmilles, Valmorin", civilite: "mr" }, "Création d'un massif", [
      ["Arrachage de la haie de thuyas et évacuation", "12", "ml", "18.00"],
      ["Décompactage et amendement du sol", "15", "m²", "8.50"],
      ["Fourniture et plantation de vivaces", "30", "u", "9.50"],
      ["Paillage en écorce de pin", "15", "m²", "6.00"],
    ]),
    new Date("2026-11-06T09:00:00Z")
  );
  const chantierMoulin = await devisParti(ctx, { nom: "SCI du Moulin", adresse: "3 rue du Moulin, Valmorin", civilite: "entreprise" }, "Taille et évacuation", [["Taille de haie et évacuation", "1", "forfait", "1540.00"]], true);

  // ─── La banque : les lignes de novembre et de décembre ───
  const LIGNES: [string, string, string, "entree" | "sortie", string][] = [
    ["2026-11-04", "CB POINT P VALMORIN", "186.00", "sortie", "Point P"],
    ["2026-11-09", "CB STATION DU VAL", "62.40", "sortie", "Station du Val"],
    ["2026-11-10", "PRLV PRET CAMION", "412.50", "sortie", "Banque"],
    ["2026-11-16", "VIR M LEMAIRE F2026-000001", "862.20", "entree", "M. Lemaire"],
    ["2026-11-20", "VIR SCI DU MOULIN ACOMPTE DEVIS", "554.40", "entree", "SCI du Moulin"],
    ["2026-11-25", "CB LE RELAIS", "28.60", "sortie", "Le Relais"],
    ["2026-11-30", "PRLV URSSAF", "612.00", "sortie", "Urssaf"],
    ["2026-12-02", "CB POINT P VALMORIN", "66.00", "sortie", "Point P"],
    ["2026-12-04", "VIR PEPINIERE DES COTEAUX", "685.93", "sortie", "Pépinière des Coteaux"],
    ["2026-12-08", "CB STATION DU VAL", "71.40", "sortie", "Station du Val"],
    ["2026-12-10", "PRLV PRET CAMION", "412.50", "sortie", "Banque"],
    // 1 848,00 € de facture, moins les 554,40 € d'acompte déjà reçus.
    ["2026-12-15", "VIR SCI DU MOULIN F2026-000003", "1293.60", "entree", "SCI du Moulin"],
    ["2026-12-16", "CB QUINCAILLERIE MOREAU", "143.20", "sortie", "Quincaillerie Moreau"],
    ["2026-12-18", "PRLV URSSAF", "612.00", "sortie", "Urssaf"],
  ];
  const posees = await ajouterMouvements(
    ctx,
    LIGNES.map(([date, libelle, montant, sens, contrepartie], i) => ({ cle: `SITE-${marque}-${i}`, date, montant, sens, contrepartie, libelle }))
  );
  if (posees !== LIGNES.length) throw new Error(`${posees} lignes posées sur ${LIGNES.length}.`);
  // La banque reliée, lue aujourd'hui : l'écran dit son nom et sa lecture. Lue il
  // y a moins d'une demi-heure, l'écran ne la relit pas (`lireLaBanque`).
  await enregistrerLiaison(ctx, { session: `planche-${marque}`, comptes: ["planche"], banque: "Crédit Agricole", accordJusquAu: new Date(Date.now() + 80 * 86400_000) });
  await marquerBanqueLue(ctx, new Date());
  // `atlas_app` ne lit rien sans contexte (zéro ligne, sans erreur) : la lecture
  // passe par le propriétaire, dans le contexte de l'entreprise.
  await proprietaire.query("BEGIN");
  await proprietaire.query("SELECT set_config('app.entreprise_id', $1, true)", [ctx.entrepriseId]);
  const { rows: mouvements } = await proprietaire.query<{ id: string; libelle: string; jour: string }>("SELECT id, libelle, to_char(jour, 'YYYY-MM-DD') AS jour FROM mouvements_bancaires");
  await proprietaire.query("COMMIT");
  const ligne = (jour: string, debut: string) => {
    const m = mouvements.find((x) => x.jour === jour && x.libelle.startsWith(debut));
    if (!m) throw new Error(`La ligne ${jour} ${debut} est introuvable (${mouvements.length} lues).`);
    return m.id;
  };

  // ─── Novembre : tout est justifié ───
  const patron = await entrer(valmorin.email);
  fait(await relierTicket(ctx, ligne("2026-11-04", "CB POINT P"), await achat(ctx, "2026-11-04", "Point P", 186, 31, "materiel", await ticket(ctx, "POINT P VALMORIN", "04/11/2026  08:12", "155,00", "31,00", "186,00")), "patron"), "Point P");
  fait(await relierTicket(ctx, ligne("2026-11-09", "CB STATION"), await achat(ctx, "2026-11-09", "Station du Val", 62.4, 10.4, "carburant", await ticket(ctx, "STATION DU VAL", "09/11/2026  07:41", "52,00", "10,40", "62,40")), "patron"), "Station");
  fait(await poserMotif(ctx, ligne("2026-11-10", "PRLV PRET"), "pret"), "Prêt");
  // L'acompte de la SCI du Moulin : « Noter un acompte » sur son chantier, puis sa ligne
  // de banque reliée à lui, comme le Check up le fait (`relierLaRemise`). La
  // question du virement ne le proposerait pas : son devis est parti
  // aujourd'hui pour Cause, après le virement (`proposerFacture`), et un devis
  // envoyé ne se modifie plus.
  const note = await noterAcompteDuChantier(ctx, chantierMoulin, { date: "2026-11-20", montant: "554.40", moyen: "virement" });
  if (!note.ok) throw new Error(`L'acompte de la SCI du Moulin : ${note.raison}`);
  const acompteNote = note.acomptes.notes.at(-1)!.id;
  fait(await relierLaRemise(ctx, ligne("2026-11-20", "VIR SCI DU MOULIN ACOMPTE"), acompteNote), "La ligne de l'acompte");
  const factureDAcompte = await faireLaFactureDAcompte(ctx, acompteNote, new Date("2026-11-20T10:00:00Z"));
  if (!factureDAcompte.ok) throw new Error(`La facture d'acompte ne se fait pas : ${factureDAcompte.raison}`);
  fait(await marquerTicketPerdu(ctx, ligne("2026-11-25", "CB LE RELAIS")), "Ticket perdu");
  fait(await poserMotif(ctx, ligne("2026-11-30", "PRLV URSSAF"), "impots"), "Urssaf");
  // « Impôts, cotisations » range au 635 ; les cotisations du patron vont au 646,
  // comme un comptable les rangerait. Le geste existe : la catégorie se change.
  fait(await poserCategorie(ctx, ligne("2026-11-30", "PRLV URSSAF"), "cotisationsPatron"), "Urssaf au 646");

  // Ma TVA de novembre, juste avant et juste après le « oui » au virement de M.
  // Lemaire : aux encaissements, sa TVA entre le jour où il paie.
  await ouvrir(patron, "/termines/tva?annee=2026&t=11", "main");
  await prendre(patron, "tva-avant");
  fait(await confirmerLaLigneRecue(ctx, ligne("2026-11-16", "VIR M LEMAIRE"), lemaire.id, "862.20"), "Lemaire");
  await ouvrir(patron, "/termines/tva?annee=2026&t=11", "main");
  await prendre(patron, "tva-apres");

  // La facture de M. Lemaire, à 200 points par pouce comme `images/nov-facture.jpg`,
  // et l'endroit de sa TVA, d'où la scène de la page la fait partir.
  const facture = await pageDuPdf(await pdfDe(patron, `/api/factures/${lemaire.id}/pdf`), "facture", 1, 200, null);
  const mots = execFileSync("pdftotext", ["-bbox", "-f", "1", "-l", "1", facture, "-"], { encoding: "utf8" });
  const [largeurPdf, hauteurPdf] = (/<page width="([\d.]+)" height="([\d.]+)"/.exec(mots) ?? []).slice(1).map(Number);
  // « 143,70 » puis « € » : le montant des totaux, à droite, le dernier des deux.
  const tva = [...mots.matchAll(/<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="[\d.]+" yMax="([\d.]+)">143,70<\/word>\s*<word xMin="[\d.]+" yMin="[\d.]+" xMax="([\d.]+)" yMax="[\d.]+">€<\/word>/g)]
    .map((m) => m.slice(1).map(Number))
    .at(-1);
  if (!tva || !largeurPdf || !hauteurPdf) throw new Error("La TVA de 143,70 € n'est pas lue sur la facture.");
  const [x0, y0, y1, x1] = tva as [number, number, number, number];
  console.log(`  SOURCE de la scène TVA : {x:${((x0 + x1) / 2 / largeurPdf).toFixed(4)},y:${((y0 + y1) / 2 / hauteurPdf).toFixed(4)},l:${((x1 - x0) / largeurPdf).toFixed(4)}}`);
  // La facture d'acompte, son haut seulement : le montant et sa TVA.
  await pageDuPdf(await pdfDe(patron, `/api/factures/acompte/${factureDAcompte.factureDAcompte.id}/pdf`), "facture-acompte", 1, 150, 860);

  const arret = await arreterLeDossier(ctx, { du: "2026-11-01", au: "2026-11-30", maintenant: new Date() });
  if (!arret.ok) throw new Error(`Le dossier ne s'arrête pas : ${arret.raison}`);
  const novembre = (await listerDossiers(ctx)).find((d) => d.du === "2026-11-01")!;

  // ─── Décembre, en cours ───
  // Le Point P relié, le prêt et l'Urssaf rangés, la SCI payée de son reste. La
  // station a son ticket scanné, pas encore relié : le Check up le reliera. La
  // pépinière et la quincaillerie attendent leur pièce.
  const moulin = await facturer(ctx, chantierMoulin, new Date("2026-12-11T09:00:00Z"));
  fait(await relierTicket(ctx, ligne("2026-12-02", "CB POINT P"), await achat(ctx, "2026-12-02", "Point P", 66, 11, "materiel", await ticket(ctx, "POINT P VALMORIN", "02/12/2026  10:05", "55,00", "11,00", "66,00")), "patron"), "Point P déc.");
  await achat(ctx, "2026-12-08", "Station du Val", 71.4, 11.9, "carburant", await ticket(ctx, "STATION DU VAL", "08/12/2026  17:20", "59,50", "11,90", "71,40"));
  fait(await poserMotif(ctx, ligne("2026-12-10", "PRLV PRET"), "pret"), "Prêt déc.");
  fait(await poserMotif(ctx, ligne("2026-12-18", "PRLV URSSAF"), "impots"), "Urssaf déc.");
  fait(await poserCategorie(ctx, ligne("2026-12-18", "PRLV URSSAF"), "cotisationsPatron"), "Urssaf déc. au 646");
  fait(await confirmerLaLigneRecue(ctx, ligne("2026-12-15", "VIR SCI DU MOULIN"), moulin.id, "1293.60"), "SCI du Moulin");

  // ─── Sans banque : Élagage Moreau note ses règlements et photographie ses tickets ───
  const chezMoreau = moreau.ctx;
  const garnier = await facturer(
    chezMoreau,
    await devisParti(chezMoreau, { nom: "Garnier", adresse: "7 rue des Tilleuls, Valmorin", civilite: "mr" }, "Abattage d'un frêne", [["Abattage et évacuation d'un frêne", "1", "forfait", "650.00"]]),
    new Date("2026-12-09T09:00:00Z")
  );
  fait(await noterPaiement(chezMoreau, garnier.id, { date: "2026-12-14", montant: "780.00", moyen: "cheque", numero: "4471023" }), "Le chèque de M. Garnier");
  await achat(chezMoreau, "2026-12-05", "Station du Val", 58.8, 9.8, "carburant", await ticket(chezMoreau, "STATION DU VAL", "05/12/2026  07:55", "49,00", "9,80", "58,80"));
  await achat(chezMoreau, "2026-12-12", "Point P", 96, 16, "materiel", await ticket(chezMoreau, "POINT P VALMORIN", "12/12/2026  11:30", "80,00", "16,00", "96,00"));
  await atelier.close();

  // ─── Le cabinet : invité par les trois, entré par un code posé ici ───
  for (const e of [valmorin, moreau, coteau]) fait(await inviterUnComptable(e.ctx, { email: cabinet, nom: "Claire Martin" }, `${BASE}/comptable/connexion`), "L'invitation");
  await demanderUnCodeComptable(cabinet, new Date());
  await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.comptable_email', ${cabinet}, true)`);
    await tx.execute(sql`UPDATE codes_comptables SET empreinte = ${empreinteDuCode("424242", cabinet, getEnv().authSecret)}`);
  });
  const entree = await entrerAvecLeCode(cabinet, "424242", new Date());
  if (!entree.ok) throw new Error(entree.raison);
  const acces = (await accesDeLEntreprise(ctx)).personnes[0]!.id;

  // ─── Le dossier arrêté : trois morceaux de son PDF, pris en haut de leur page ───
  // (150 points par pouce, la largeur d'une page A4 : 1241 pixels) : le
  // sommaire, la ligne du Point P et son ticket, la page des photos. La table
  // est sous RLS : elle ne se lit que dans le contexte de l'entreprise.
  await proprietaire.query("BEGIN");
  await proprietaire.query("SELECT set_config('app.entreprise_id', $1, true)", [ctx.entrepriseId]);
  const { rows: [dossierRange] } = await proprietaire.query<{ fichier_cle: string; excel_cle: string | null; fec_cle: string | null }>(
    "SELECT fichier_cle, excel_cle, fec_cle FROM dossiers_comptables WHERE id = $1",
    [novembre.id]
  );
  await proprietaire.query("COMMIT");
  if (!dossierRange) throw new Error("Le PDF du dossier de novembre n'est pas rangé.");
  const dossierPdf = await lireObjet(dossierRange.fichier_cle);
  // Une page se trouve par son titre : chaque rubrique en plus (un acompte,
  // un avoir) décale les suivantes.
  writeFileSync(join(atelierPdf, "dossier.pdf"), dossierPdf);
  const pages = execFileSync("pdftotext", ["-layout", join(atelierPdf, "dossier.pdf"), "-"], { encoding: "utf8" }).split("\f");
  const pageQuiDit = (titre: RegExp) => {
    const i = pages.findIndex((t) => titre.test(t.trimStart().split("\n")[0] ?? ""));
    if (i < 0) throw new Error(`Aucune page du dossier ne commence par ${titre}.`);
    return i + 1;
  };
  for (const [nom, titre, haut] of [["pdf-sommaire", /Dossier justifié|POUR MON COMPTABLE/, 1000], ["pdf-ligne", /^Matériaux et plants/, 470], ["pdf-photos", /^Les photos des justificatifs/, 1000]] as const) {
    await pageDuPdf(dossierPdf, nom, pageQuiDit(titre), 150, haut);
  }
  // L'Excel et le FEC restent dans le stockage, où la page en recopie les cases.
  console.log(`  L'Excel et le FEC, à recopier : ${dossierRange.excel_cle}, ${dossierRange.fec_cle}`);

  // ─── Chez le patron ───
  await ouvrir(patron, "/termines/comptable", '[data-atlas="mes-dossiers"]');
  await amener(patron, '[data-atlas="a-regarder"]', 110);
  await patron.getByRole("button", { name: /check up/i }).first().click();
  await patron.waitForTimeout(2500);
  await prendre(patron, "checkup");
  // Après le Check up, ce qui attend encore : des lignes que rien ne justifie.
  await ouvrir(patron, "/termines/comptable", '[data-atlas="mes-dossiers"]');
  await amener(patron, '[data-atlas="a-regarder"]', 110);
  await prendre(patron, "a-justifier");
  await ouvrir(patron, "/termines/comptable/2026-12", '[data-atlas="releve"]');
  await prendre(patron, "releve");
  await ouvrir(patron, "/termines/comptable/dossiers", '[data-atlas="dossier-range"]');
  await prendre(patron, "mes-dossiers");
  await ouvrir(patron, "/termines/comptable/votre-comptable", '[data-atlas="ce-que-votre-comptable-voit"]');
  await prendre(patron, "votre-comptable");
  await patron.goto(`${BASE}/reglages/banque`, { waitUntil: "networkidle", timeout: 180_000 });
  await patron.waitForTimeout(1200);
  await sansPastille(patron);
  await patron.getByText("Sur ce compte", { exact: true }).locator("xpath=ancestor::section[1]").screenshot({ path: `${S}/compta-sur-ce-compte.jpg`, type: "jpeg", quality: 88 });
  await ouvrir(patron, "/termines/tva?annee=2026&t=12", "main");
  await prendre(patron, "tva-decembre");

  // ─── Sans banque ───
  const chezCoteau = await entrer(coteau.email);
  await ouvrir(chezCoteau, "/termines/comptable", '[data-atlas="relier-ma-banque"]');
  await prendre(chezCoteau, "sans-banque");
  const chezElagage = await entrer(moreau.email);
  await ouvrir(chezElagage, "/termines/comptable", "main");
  await prendre(chezElagage, "sans-banque-rempli");

  // ─── Chez elle : la porte, ses clients, le dossier à vérifier ───
  const porte = await nouveau();
  await ouvrir(porte.page, "/comptable/connexion", "input");
  await prendre(porte.page, "porte");
  await porte.contexte.addCookies([{ name: COOKIE_COMPTABLE, value: entree.jeton, url: BASE }]);
  await ouvrir(porte.page, "/comptable/clients", "main");
  await prendre(porte.page, "clients");
  await ouvrir(porte.page, `/comptable/clients/${acces}`, "main");
  await prendre(porte.page, "client");
  await ouvrir(porte.page, `/comptable/clients/${acces}/${novembre.id}/verifier`, '[data-atlas="lignes-du-comptable"]');
  await prendre(porte.page, "verifier");
  await porte.page.locator('[data-atlas="ligne-du-comptable"]', { hasText: "POINT P" }).locator('[data-atlas="ouvrir-justificatif"]').first().click();
  await porte.page.waitForTimeout(900);
  // La ligne ouverte, sans le bas de l'écran : sa pièce, sa TVA, son compte.
  await porte.page.screenshot({ path: `${S}/compta-verifier-ligne.jpg`, type: "jpeg", quality: 86, clip: { x: 0, y: 0, width: 390, height: 1400 / 3 } });
  console.log(`Capturé dans ${S} (${valmorin.email}, dossier ${novembre.id})`);
} finally {
  rmSync(atelierPdf, { recursive: true, force: true });
  await nav.close();
  await proprietaire.end();
  await pool.end();
}
