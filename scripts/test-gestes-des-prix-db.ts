import assert from "node:assert/strict";
import { Pool } from "pg";
import { pool } from "../src/server/db/client";
import { sousSonContexte } from "./_sous-son-contexte";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import { ajouterDevisRecu, creerSociete, prixAchatCandidats } from "../src/server/repositories/fournisseurs-partenaires";
import {
  accepterLignesDuDevisAction,
  ajouterLEtiquetteAction,
  ajouterPrixAction,
  augmenterLesPrixAction,
  changerPrixAction,
  deposerDevisRecuAction,
  lireUnDevisSansSocieteAction,
  retirerDevisRecuAction,
  retirerPrixAction,
} from "../src/app/reglages/fournisseurs/actions";
import { fermerLimiteur } from "../src/server/rate-limit";
import { _reinitialiserFabriqueLLM } from "../src/server/ai/providers/llm/fabrique";
import type { FournisseurLLM } from "../src/server/ai/providers/llm/interface";
import sharp from "sharp";
import { jourIso, jourNumerique } from "../src/lib/jour";
import { nettoyerBase } from "./_test-db";

// **Les gestes de la partie « Prix » d'un fournisseur**, sa planche du
// 27 décembre 2026 (« tout le reste est bon, tu peux coder ») : changer un prix
// en touchant sa ligne, augmenter tous ses prix, ajouter l'article d'une
// étiquette scannée (choix A : son prix tapé). Puis sa demande du même jour :
// *« des tests en base réelle pour vérifier avec plusieurs situations que tout
// fonctionne et que rien n'est passé ailleurs »*.
//
// Par la porte d'entrée (CLAUDE.md §5 quater) : les actions que l'écran
// appelle, sous `atlas_app`, au travers de la RLS. Ce qui se lit en base se lit
// sous le rôle propriétaire, entreprise posée, retirés compris.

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
type PrixEnBase = {
  id: string;
  nom: string;
  reference: string | null;
  unite: string;
  prix: string;
  avant: string | null;
  source: string;
  remplace: string | null;
  devis: string | null;
  retire: boolean;
};

const proprietaire = new Pool({ connectionString: process.env.DATABASE_ADMIN_URL });
const jour = jourNumerique(jourIso(new Date()));

/** Une requête nue, sous le contexte de l'entreprise, par la porte commune des suites. */
const sousLEntreprise = <T>(ctx: Ctx, requete: string, valeurs: unknown[] = []): Promise<T[]> =>
  sousSonContexte(proprietaire, ctx.entrepriseId, async (c) => (await c.query(requete, valeurs)).rows as T[]);

async function entreprise(n: string): Promise<Ctx> {
  const { entreprise: e, utilisateurId } = await entreprisesRepo.creerEntreprise(
    { nom: `Paysage ${n}` },
    { email: `gestes-prix-${n}-${Date.now()}@t.test` }
  );
  return { entrepriseId: e.id, utilisateurId };
}

function jouerEn(ctx: Ctx) {
  process.env.AUTH_TEST_UTILISATEUR_ID = ctx.utilisateurId;
}

async function devisRecu(ctx: Ctx, societeId: string, nom: string) {
  const d = await ajouterDevisRecu(ctx, societeId, {
    nom,
    fichierCle: `entreprises/${ctx.entrepriseId}/devis-recus/${nom}.pdf`,
    fichierNom: `${nom}.pdf`,
    nature: "pdf",
    genre: "devis",
  });
  return d.id;
}

async function prendre(devisId: string, lignes: { designation: string; unite: string; prixHt: string }[]) {
  const r = await accepterLignesDuDevisAction(devisId, lignes);
  assert.ok(r.ok, `« Prendre ces prix » refusé : ${!r.ok ? r.raison : ""}`);
  assert.equal(r.ajoutes, lignes.length);
}

/** Un prix tapé par « Ajouter ce prix », le geste de l'écran. */
async function taper(societeId: string, nom: string, unite: string, prix: string) {
  const r = await ajouterPrixAction(societeId, { nom, unite, prix });
  assert.ok(r.ok, `« Ajouter ce prix » refusé : ${!r.ok ? r.raison : ""}`);
}

async function prixEnBase(ctx: Ctx, societeId: string): Promise<PrixEnBase[]> {
  return sousLEntreprise<PrixEnBase>(
    ctx,
    `SELECT id, nom, reference, unite, prix_ht::text AS prix, prix_avant::text AS avant, source, remplace_id AS remplace,
            devis_recu_id AS devis, deleted_at IS NOT NULL AS retire
       FROM prix_achat WHERE societe_id = $1 ORDER BY created_at, nom`,
    [societeId]
  );
}

/** « nom|prix|prix barré » de chaque prix en vigueur, par ordre de nom. */
async function enVigueur(ctx: Ctx, societeId: string): Promise<string[]> {
  return (await prixEnBase(ctx, societeId))
    .filter((p) => !p.retire)
    .map((p) => `${p.nom}|${p.prix}|${p.avant ?? ""}`)
    .sort();
}

const vivant = async (ctx: Ctx, societeId: string, nom: string) => {
  const p = (await prixEnBase(ctx, societeId)).filter((x) => !x.retire && x.nom === nom);
  assert.equal(p.length, 1, `« ${nom} » : ${p.length} prix en vigueur au lieu d'un`);
  return p[0];
};

async function main() {
  await nettoyerBase();
  const A = await entreprise("A");
  const B = await entreprise("B");

  // Une société de A qu'aucun geste ne vise, et une de B : relues à la fin, à l'identique.
  jouerEn(A);
  const temoin = await creerSociete(A, "fournisseur", "Pépinière témoin");
  await taper(temoin.id, "Photinia 60/80", "pièce", "19");
  const temoinAvant = await prixEnBase(A, temoin.id);
  jouerEn(B);
  const chezB = await creerSociete(B, "fournisseur", "Pépinière de B");
  await taper(chezB.id, "Arrosoir", "pièce", "8,90");
  const chezBAvant = await prixEnBase(B, chezB.id);
  jouerEn(A);

  // ── Changer un prix ─────────────────────────────────────────────────────
  await test("changer un prix tapé : l'ancien se lit barré, le nom, l'unité et la référence restent", async () => {
    const s = await creerSociete(A, "fournisseur", "Jardinerie Martin");
    await taper(s.id, "Arrosoir", "pièce", "8,90");
    const avant = await vivant(A, s.id, "Arrosoir");
    await sousLEntreprise(A, `UPDATE prix_achat SET reference = 'AR-10' WHERE id = $1`, [avant.id]);
    assert.deepEqual(await changerPrixAction(avant.id, "9,50"), { ok: true, change: true });
    const apres = await vivant(A, s.id, "Arrosoir");
    assert.deepEqual(
      { prix: apres.prix, avant: apres.avant, unite: apres.unite, reference: apres.reference, remplace: apres.remplace, devis: apres.devis, source: apres.source },
      { prix: "9.50", avant: "8.90", unite: "pièce", reference: "AR-10", remplace: avant.id, devis: null, source: `Tapé le ${jour}` }
    );
    assert.equal((await prixEnBase(A, s.id)).find((p) => p.id === avant.id)?.retire, true, "l'ancien prix n'est pas retiré : il a été changé sur place");
  });

  await test("le même montant, écrit autrement, ne remplace rien", async () => {
    const s = await creerSociete(A, "fournisseur", "Jardinerie Lenoir");
    await taper(s.id, "Sac de terreau", "sac", "12.5");
    const p = await vivant(A, s.id, "Sac de terreau");
    assert.deepEqual(await changerPrixAction(p.id, "12,50 €"), { ok: true, change: false });
    assert.equal((await prixEnBase(A, s.id)).length, 1, "une ligne neuve est née d'un prix inchangé");
  });

  await test("un prix refusé dit pourquoi, comme à l'ajout, et ne touche à rien", async () => {
    const s = await creerSociete(A, "fournisseur", "Jardinerie Petit");
    await taper(s.id, "Bêche", "pièce", "30");
    const p = await vivant(A, s.id, "Bêche");
    const ajout = await ajouterPrixAction(s.id, { nom: "Bêche", unite: "pièce", prix: "-5" });
    const change = await changerPrixAction(p.id, "-5");
    assert.equal(change.ok, false);
    assert.equal(!change.ok && change.raison, !ajout.ok && ajout.raison, "le changement refuse « -5 » autrement que l'ajout");
    assert.deepEqual(await changerPrixAction(p.id, ""), { ok: false, raison: "Tapez son prix hors taxes." });
    assert.deepEqual(await changerPrixAction("00000000-0000-4000-8000-000000000000", "10"), { ok: false, raison: "Ce prix n’existe plus." });
    assert.deepEqual(await changerPrixAction("pas-un-id", "10"), { ok: false, raison: "Ce prix n’existe plus." });
    assert.deepEqual(await enVigueur(A, s.id), ["Bêche|30.00|"]);
  });

  await test("un prix déjà retiré ne se change plus", async () => {
    const s = await creerSociete(A, "fournisseur", "Jardinerie Roux");
    await taper(s.id, "Râteau", "pièce", "15");
    const p = await vivant(A, s.id, "Râteau");
    assert.deepEqual(await retirerPrixAction(p.id), { ok: true });
    assert.deepEqual(await changerPrixAction(p.id, "16"), { ok: false, raison: "Ce prix n’existe plus." });
    assert.deepEqual(await enVigueur(A, s.id), []);
  });

  await test("un prix venu d'un devis, changé, puis le devis retiré : son prix reste, barré sur celui d'avant le devis", async () => {
    const s = await creerSociete(A, "fournisseur", "Pépinière Moreau");
    await taper(s.id, "Laurier palme", "pièce", "20");
    const d = await devisRecu(A, s.id, "Devis janvier");
    await prendre(d, [{ designation: "Laurier palme", unite: "pièce", prixHt: "25.00" }]);
    const duDevis = await vivant(A, s.id, "Laurier palme");
    assert.equal(duDevis.devis, d);
    assert.deepEqual(await changerPrixAction(duDevis.id, "23"), { ok: true, change: true });
    assert.deepEqual(await enVigueur(A, s.id), ["Laurier palme|23.00|25.00"]);
    assert.deepEqual(await retirerDevisRecuAction(d), { ok: true });
    assert.deepEqual(await enVigueur(A, s.id), ["Laurier palme|23.00|20.00"], "le prix changé est parti avec le devis, ou le prix tapé est revenu à côté");
  });

  // ── Augmenter tous les prix ─────────────────────────────────────────────
  await test("augmenter de 5 % : chaque prix au centime le plus proche, l'ancien barré, la source le dit", async () => {
    const s = await creerSociete(A, "fournisseur", "Pépinière du Val");
    await taper(s.id, "Arrosoir", "pièce", "8,90");
    await taper(s.id, "Lavande", "pièce", "14,90");
    await taper(s.id, "Étiquette", "pièce", "0,33");
    const ids = (await prixEnBase(A, s.id)).map((p) => p.id);
    assert.deepEqual(await augmenterLesPrixAction(s.id, ids, "5"), { ok: true, augmentes: 3 });
    assert.deepEqual(await enVigueur(A, s.id), ["Arrosoir|9.35|8.90", "Lavande|15.65|14.90", "Étiquette|0.35|0.33"]);
    const tous = await prixEnBase(A, s.id);
    for (const p of tous.filter((x) => !x.retire)) {
      assert.equal(p.source, `Augmenté de 5 % le ${jour}`);
      assert.ok(p.remplace && ids.includes(p.remplace), `« ${p.nom} » ne garde pas la trace du prix qu'il remplace`);
      assert.equal(p.devis, null);
    }
    assert.ok(tous.filter((x) => ids.includes(x.id)).every((x) => x.retire), "un ancien prix est resté en vigueur à côté du nouveau");
  });

  await test("seuls les prix qu'il a vus montent : un prix arrivé entre-temps reste, un prix retiré entre-temps aussi", async () => {
    const s = await creerSociete(A, "fournisseur", "Pépinière Blanc");
    await taper(s.id, "Buis", "pièce", "10");
    await taper(s.id, "If", "pièce", "20");
    const vus = (await prixEnBase(A, s.id)).map((p) => p.id);
    await taper(s.id, "Houx", "pièce", "30");
    assert.deepEqual(await retirerPrixAction(vus[1]), { ok: true });
    assert.deepEqual(await augmenterLesPrixAction(s.id, vus, "10"), { ok: true, augmentes: 1 });
    assert.deepEqual(await enVigueur(A, s.id), ["Buis|11.00|10.00", "Houx|30.00|"]);
  });

  await test("un taux à virgule se lit et se dit à la française", async () => {
    const s = await creerSociete(A, "fournisseur", "Pépinière Garnier");
    await taper(s.id, "Rosier", "pièce", "12");
    const ids = (await prixEnBase(A, s.id)).map((p) => p.id);
    assert.deepEqual(await augmenterLesPrixAction(s.id, ids, "7,5"), { ok: true, augmentes: 1 });
    const p = await vivant(A, s.id, "Rosier");
    assert.deepEqual([p.prix, p.avant, p.source], ["12.90", "12.00", `Augmenté de 7,5 % le ${jour}`]);
  });

  await test("un taux refusé ne touche à rien, et le dit", async () => {
    const s = await creerSociete(A, "fournisseur", "Pépinière Lefèvre");
    await taper(s.id, "Thuya", "pièce", "9");
    const ids = (await prixEnBase(A, s.id)).map((p) => p.id);
    for (const taux of ["", "0", "abc", "101", "-5", "5,55"]) {
      assert.deepEqual(await augmenterLesPrixAction(s.id, ids, taux), { ok: false, raison: "Entre 0,1 et 100 %." }, `« ${taux} »`);
    }
    assert.deepEqual(await augmenterLesPrixAction(s.id, ["pas-un-id"], "5"), { ok: false, raison: "Ces prix ne se lisent pas. Rechargez l’écran." });
    assert.deepEqual(await enVigueur(A, s.id), ["Thuya|9.00|"]);
  });

  await test("la hausse touche les prix d'une seule société, même si on lui en glisse d'une autre", async () => {
    const s = await creerSociete(A, "fournisseur", "Pépinière Fabre");
    const autre = await creerSociete(A, "fournisseur", "Pépinière Mercier");
    await taper(s.id, "Olivier", "pièce", "50");
    await taper(autre.id, "Olivier", "pièce", "55");
    const ids = [...(await prixEnBase(A, s.id)), ...(await prixEnBase(A, autre.id))].map((p) => p.id);
    assert.deepEqual(await augmenterLesPrixAction(s.id, ids, "10"), { ok: true, augmentes: 1 });
    assert.deepEqual(await enVigueur(A, autre.id), ["Olivier|55.00|"]);
  });

  await test("un prix augmenté, puis le devis d'où il venait retiré : le prix augmenté reste, barré sur celui d'avant", async () => {
    const s = await creerSociete(A, "fournisseur", "Pépinière Robin");
    await taper(s.id, "Érable", "pièce", "40");
    const d = await devisRecu(A, s.id, "Devis érable");
    await prendre(d, [{ designation: "Érable", unite: "pièce", prixHt: "44.00" }]);
    const ids = (await prixEnBase(A, s.id)).filter((p) => !p.retire).map((p) => p.id);
    assert.deepEqual(await augmenterLesPrixAction(s.id, ids, "5"), { ok: true, augmentes: 1 });
    assert.deepEqual(await enVigueur(A, s.id), ["Érable|46.20|44.00"]);
    assert.deepEqual(await retirerDevisRecuAction(d), { ok: true });
    assert.deepEqual(await enVigueur(A, s.id), ["Érable|46.20|40.00"]);
  });

  await test("le chiffrage de ses devis ne propose que le prix augmenté, jamais l'ancien à côté", async () => {
    const proposes = (await prixAchatCandidats(A)).filter((c) => c.societeNom === "Pépinière du Val");
    assert.deepEqual(proposes.map((c) => `${c.nom}|${c.prixHt}`).sort(), ["Arrosoir|9.35", "Lavande|15.65", "Étiquette|0.35"]);
  });

  // ── L'étiquette scannée ─────────────────────────────────────────────────
  const photinia = { nom: "Photinia x fraseri 'Red Robin' C10L 080/100", reference: "3760187452319" };

  await test("une étiquette entre au prix qu'il a tapé, à la pièce, avec sa référence ; ni devis ni photo", async () => {
    const s = await creerSociete(A, "fournisseur", "Pépinière des Landes");
    assert.deepEqual(await ajouterLEtiquetteAction(s.id, photinia, "24"), { ok: true });
    const p = await vivant(A, s.id, photinia.nom);
    assert.deepEqual(
      { prix: p.prix, avant: p.avant, unite: p.unite, reference: p.reference, devis: p.devis, source: p.source },
      { prix: "24.00", avant: null, unite: "pièce", reference: photinia.reference, devis: null, source: `Étiquette scannée le ${jour}, réf. ${photinia.reference}` }
    );
    const devis = await sousLEntreprise<{ n: number }>(A, `SELECT count(*)::int AS n FROM devis_recus WHERE societe_id = $1`, [s.id]);
    assert.equal(devis[0].n, 0, "un devis est né d'une étiquette");
  });

  await test("la même étiquette reprise l'an d'après remplace le prix, barré, par sa référence même si le nom a bougé", async () => {
    const [s] = await sousLEntreprise<{ id: string }>(A, `SELECT id FROM societes_achat WHERE nom = 'Pépinière des Landes'`);
    assert.deepEqual(await ajouterLEtiquetteAction(s.id, { ...photinia, nom: "Photinia Red Robin C10L 080/100" }, "26,50"), { ok: true });
    assert.deepEqual(await enVigueur(A, s.id), ["Photinia Red Robin C10L 080/100|26.50|24.00"]);
  });

  await test("une étiquette sans prix tapé, sans nom ou chez un partenaire est refusée, et le dit", async () => {
    const s = await creerSociete(A, "fournisseur", "Pépinière Morel");
    const p = await creerSociete(A, "partenaire", "Élagage Dupont");
    assert.deepEqual(await ajouterLEtiquetteAction(s.id, photinia, ""), { ok: false, raison: "Tapez son prix hors taxes." });
    assert.deepEqual(await ajouterLEtiquetteAction(s.id, { nom: "  ", reference: null }, "10"), { ok: false, raison: "Donnez son nom." });
    assert.deepEqual(await ajouterLEtiquetteAction(p.id, photinia, "10"), { ok: false, raison: "Une étiquette se scanne chez un fournisseur." });
    assert.deepEqual(await enVigueur(A, s.id), []);
    assert.deepEqual(await enVigueur(A, p.id), []);
  });

  // ── Ce qui arrive par une porte : un devis ou une étiquette ─────────────
  // Sa capture du 28 décembre 2026 : la photo du photinia, prise depuis sa
  // photothèque par « Importer un fichier », lue comme un devis, gardée sous
  // « Devis » avec « 1 ligne laissée de côté ». Puis sa règle du même jour :
  // *« Peu importe par quelle porte je passe, il doit pouvoir reconnaître et
  // enregistrer un devis [ou] une étiquette »*. Toutes les portes passent par
  // l'action de l'écran (`deposerDevisRecuAction`) ; le scan y ajoute sa porte.
  //
  // Le vrai lecteur demande une clé créditée, que cette suite n'a pas : il se
  // rejoue sur son espace. Ici, ce que l'action fait de ses réponses.
  const consignes: string[] = [];
  /**
   * Un lecteur qui répond à chaque consigne par la sienne : par le scan, les
   * deux lectures partent ensemble, et leur ordre n'est pas sûr. Chaque consigne se reconnaît à sa première phrase ; une consigne sans
   * réponse rend la panne.
   */
  const lecteur = (r: { devis?: string; etiquette?: string }): FournisseurLLM => ({
    nom: "suite",
    async genererTexte() {
      return { succes: true, texte: "" };
    },
    async lireImages(systeme) {
      const laquelle = systeme.startsWith("Tu lis un devis") ? "devis" : systeme.startsWith("Tu lis l'étiquette") ? "etiquette" : "autre";
      consignes.push(laquelle);
      const texte = laquelle === "autre" ? undefined : r[laquelle];
      return texte === undefined ? { succes: false, erreur: { type: "fournisseur_indisponible", message: "Cause IA est en pause." } } : { succes: true, texte };
    },
  });
  const LU_COMME_UN_DEVIS = (etiquette: boolean) =>
    JSON.stringify({ etiquette, lignes: [{ designation: "Photinia x fraseri 'Red Robin' C10L 080/100", reference: "3760187452319", prix_unitaire_ht: null }] });
  const UN_VRAI_DEVIS = JSON.stringify({
    etiquette: false,
    fournisseur: { nom: "Pépinière des Devis" },
    lignes: [{ designation: "Charme commun 125/150", quantite: "20", unite: "pièce", prix_unitaire_ht: "6,50" }],
  });
  const LU_COMME_UNE_ETIQUETTE =
    '{"designation":"Photinia x fraseri \'Red Robin\'","contenant":"C10L","taille":"080/100","reference":"3760187452319","prix_public_ttc":"29,90"}';
  const LE_PHOTINIA = { designation: "Photinia x fraseri 'Red Robin'", contenant: "C10L", taille: "080/100", reference: "3760187452319", prixPublicTtc: "29.90" };
  const photo = async () => {
    const d = new FormData();
    const png = await sharp({ create: { width: 640, height: 400, channels: 3, background: "#ffffff" } }).png().toBuffer();
    d.set("fichier", new File([new Uint8Array(png)], "etiquette.png", { type: "image/png" }));
    return d;
  };
  /** Une photo par une porte de la fiche : « Scanner une étiquette », ou les autres. */
  const deposer = async (societeId: string, porte: "scan" | "import", genre: "devis" | "facture" = "devis") => {
    const d = await photo();
    d.set("societeId", societeId);
    d.set("genre", genre);
    d.set("nom", "");
    if (porte === "scan") d.set("porte", "scan");
    return deposerDevisRecuAction(d);
  };
  const documentsDe = async (societeId: string) =>
    (await sousLEntreprise<{ n: number }>(A, `SELECT count(*)::int AS n FROM devis_recus WHERE societe_id = $1`, [societeId]))[0].n;

  await test("une étiquette, scannée ou importée sous « Devis » ou « Factures », rend ce qu'elle porte ; ni devis ni prix ne se gardent", async () => {
    const s = await creerSociete(A, "fournisseur", "Pépinière de la Photothèque");
    const avant = await sousLEntreprise<{ n: number }>(A, `SELECT (SELECT count(*) FROM devis_recus) + (SELECT count(*) FROM prix_achat) AS n`);
    for (const [porte, genre] of [["scan", "devis"], ["import", "devis"], ["import", "facture"]] as const) {
      consignes.length = 0;
      _reinitialiserFabriqueLLM(lecteur({ devis: LU_COMME_UN_DEVIS(true), etiquette: LU_COMME_UNE_ETIQUETTE }));
      assert.deepEqual(await deposer(s.id, porte, genre), { ok: true, etiquette: LE_PHOTINIA }, `par ${porte}, sous « ${genre} »`);
      assert.deepEqual([...consignes].sort(), ["devis", "etiquette"], `par ${porte} : la photo n'a pas été lue comme un devis et comme une étiquette`);
    }
    const apres = await sousLEntreprise<{ n: number }>(A, `SELECT (SELECT count(*) FROM devis_recus) + (SELECT count(*) FROM prix_achat) AS n`);
    assert.equal(apres[0].n, avant[0].n, "lire une étiquette a écrit en base");
    // Puis son prix tapé, par le geste de la feuille.
    assert.deepEqual(await ajouterLEtiquetteAction(s.id, photinia, "24"), { ok: true });
    assert.deepEqual(await enVigueur(A, s.id), [`${photinia.nom}|24.00|`]);
  });

  await test("un devis photographié, scanné ou importé, se garde comme un devis, ses lignes lues ; importé, il n'est lu qu'une fois", async () => {
    const s = await creerSociete(A, "fournisseur", "Pépinière du Scan");
    for (const [porte, lues] of [["scan", ["devis", "etiquette"]], ["import", ["devis"]]] as const) {
      consignes.length = 0;
      _reinitialiserFabriqueLLM(lecteur({ devis: UN_VRAI_DEVIS, etiquette: LU_COMME_UNE_ETIQUETTE }));
      const r = await deposer(s.id, porte);
      assert.ok(r.ok && "lecture" in r && r.lecture.ok, `le devis ${porte} n'est pas gardé : ${JSON.stringify(r)}`);
      assert.deepEqual(
        r.lecture.devis.lignes.map((l) => [l.designation, l.prixHt]),
        [["Charme commun 125/150", "6.50"]]
      );
      assert.deepEqual([...consignes].sort(), lues, `par ${porte} : ce qui a été lu`);
    }
    assert.equal(await documentsDe(s.id), 2, "un devis photographié n'est pas rangé sous « Devis »");
    assert.deepEqual(await prixEnBase(A, s.id), [], "un prix est entré avant son accord");
  });

  await test("une étiquette que la lecture du devis ne signale pas : par le scan elle se lit, par une autre porte le document se garde", async () => {
    // La revue du 28 décembre 2026 : par le scan, l'étiquette lue dépendait du
    // seul drapeau du modèle, et sans lui la photo redevenait un devis vide.
    const s = await creerSociete(A, "fournisseur", "Pépinière Sans Drapeau");
    _reinitialiserFabriqueLLM(lecteur({ devis: LU_COMME_UN_DEVIS(false), etiquette: LU_COMME_UNE_ETIQUETTE }));
    assert.deepEqual(await deposer(s.id, "scan"), { ok: true, etiquette: LE_PHOTINIA }, "par le scan, l'étiquette lue a été jetée");
    assert.equal(await documentsDe(s.id), 0, "par le scan, un devis vide a été gardé");
    const r = await deposer(s.id, "import");
    assert.ok(r.ok && "lecture" in r && r.lecture.ok && r.lecture.devis.lignes.length === 0, `importé, le document n'est pas gardé : ${JSON.stringify(r)}`);
    assert.equal(await documentsDe(s.id), 1);
    _reinitialiserFabriqueLLM(null);
  });

  await test("une étiquette que le lecteur ne lit pas se refuse en le disant, sans rien garder", async () => {
    const s = await creerSociete(A, "fournisseur", "Pépinière du Flou");
    const sansNom = { ok: false, raison: "Cause n’a pas lu de nom sur cette étiquette. Reprenez-la de plus près, bien droite." };
    for (const reponse of ['{"designation":null,"contenant":"C3L","taille":null,"reference":null,"prix_public_ttc":"9,90"}', "Je ne vois pas d'étiquette."]) {
      for (const porte of ["scan", "import"] as const) {
        _reinitialiserFabriqueLLM(lecteur({ devis: LU_COMME_UN_DEVIS(true), etiquette: reponse }));
        assert.deepEqual(await deposer(s.id, porte), sansNom, `par ${porte} : ${reponse}`);
      }
    }
    assert.equal(await documentsDe(s.id), 0, "une étiquette illisible a été gardée comme un document");
  });

  await test("sans lecture, la porte dit ce qu'il visait : le scan ne garde rien, les autres portes gardent le document", async () => {
    const s = await creerSociete(A, "fournisseur", "Pépinière en Panne");
    _reinitialiserFabriqueLLM(lecteur({}));
    assert.deepEqual(await deposer(s.id, "scan"), { ok: false, raison: "Cause IA est en pause." });
    assert.equal(await documentsDe(s.id), 0, "un scan sans lecture a gardé un devis vide");
    consignes.length = 0;
    const r = await deposer(s.id, "import");
    assert.ok(r.ok && "lecture" in r && !r.lecture.ok, `un document sans lecture n'est pas gardé : ${JSON.stringify(r)}`);
    assert.deepEqual(consignes, ["devis"], "importé, un document illisible a aussi été lu comme une étiquette");
    assert.equal(await documentsDe(s.id), 1);
    // Une étiquette lue alors que le devis ne l'est pas : par le scan, elle se lit.
    _reinitialiserFabriqueLLM(lecteur({ etiquette: LU_COMME_UNE_ETIQUETTE }));
    assert.deepEqual(await deposer(s.id, "scan"), { ok: true, etiquette: LE_PHOTINIA });
    _reinitialiserFabriqueLLM(null);
    const vide = new FormData();
    vide.set("societeId", s.id);
    assert.deepEqual(await deposerDevisRecuAction(vide), { ok: false, raison: "Aucun fichier reçu." });
    assert.equal(await documentsDe(s.id), 1);
  });

  await test("chez un partenaire, une photo reste un document, lue une seule fois", async () => {
    const p = await creerSociete(A, "partenaire", "Élagage des Devis");
    for (const porte of ["scan", "import"] as const) {
      consignes.length = 0;
      _reinitialiserFabriqueLLM(lecteur({ devis: LU_COMME_UN_DEVIS(true), etiquette: LU_COMME_UNE_ETIQUETTE }));
      const r = await deposer(p.id, porte);
      assert.ok(r.ok && "lecture" in r, `le document du partenaire n'a pas été gardé : ${JSON.stringify(r)}`);
      assert.deepEqual(consignes, ["devis"], "une étiquette s'est lue chez un partenaire");
    }
    assert.equal(await documentsDe(p.id), 2);
    _reinitialiserFabriqueLLM(null);
  });

  await test("déposée depuis la liste, sans fournisseur, une étiquette se refuse en disant où elle se lit ; un devis se lit", async () => {
    const depuisLaListe = async (rubrique: "fournisseur" | "partenaire") => {
      const d = await photo();
      d.set("rubrique", rubrique);
      return lireUnDevisSansSocieteAction(d);
    };
    const avant = await sousLEntreprise<{ n: number }>(A, `SELECT (SELECT count(*) FROM devis_recus) + (SELECT count(*) FROM societes_achat) AS n`);
    _reinitialiserFabriqueLLM(lecteur({ devis: LU_COMME_UN_DEVIS(true) }));
    assert.deepEqual(await depuisLaListe("fournisseur"), { ok: false, raison: "C’est une étiquette : elle se lit sur la fiche de son fournisseur." });
    _reinitialiserFabriqueLLM(lecteur({ devis: LU_COMME_UN_DEVIS(false) }));
    const devis = await depuisLaListe("fournisseur");
    assert.ok(devis.ok && devis.lecture.ok && !devis.lecture.devis.estUneEtiquette, `un devis lu depuis la liste est refusé : ${JSON.stringify(devis)}`);
    _reinitialiserFabriqueLLM(lecteur({ devis: LU_COMME_UN_DEVIS(true) }));
    assert.ok((await depuisLaListe("partenaire")).ok, "chez les partenaires, rien ne change");
    _reinitialiserFabriqueLLM(null);
    const apres = await sousLEntreprise<{ n: number }>(A, `SELECT (SELECT count(*) FROM devis_recus) + (SELECT count(*) FROM societes_achat) AS n`);
    assert.equal(apres[0].n, avant[0].n, "lire depuis la liste a rangé quelque chose");
  });

  // ── Le devis passe toujours par la même règle ───────────────────────────
  await test("les prix d'un devis gardent leur source et leur document après la mise en commun avec l'étiquette", async () => {
    const s = await creerSociete(A, "fournisseur", "Pépinière Chevalier");
    const d = await devisRecu(A, s.id, "Haie Durand");
    await prendre(d, [{ designation: "Charme", unite: "pièce", prixHt: "6.50" }]);
    const p = await vivant(A, s.id, "Charme");
    const [recu] = await sousLEntreprise<{ jour: string }>(A, `SELECT recu_le::text AS jour FROM devis_recus WHERE id = $1`, [d]);
    assert.deepEqual([p.devis, p.source], [d, `Lu sur le devis « Haie Durand » du ${jourNumerique(recu.jour)}`]);
  });

  // ── Deux gestes en même temps ───────────────────────────────────────────
  await test("une hausse et le retrait d'un devis en même temps, vingt fois : ni blocage, ni deux prix pour un article", async () => {
    for (let i = 0; i < 20; i++) {
      const s = await creerSociete(A, "fournisseur", `Pépinière course ${i}`);
      await taper(s.id, "Cyprès", "pièce", "10");
      const d = await devisRecu(A, s.id, `Devis course ${i}`);
      await prendre(d, [
        { designation: "Cyprès", unite: "pièce", prixHt: "12.00" },
        { designation: "Pin", unite: "pièce", prixHt: "30.00" },
      ]);
      const ids = (await prixEnBase(A, s.id)).filter((p) => !p.retire).map((p) => p.id);
      const [h, r] = await Promise.all([augmenterLesPrixAction(s.id, ids, "10"), retirerDevisRecuAction(d)]);
      assert.ok(h.ok, `hausse refusée : ${!h.ok ? h.raison : ""}`);
      assert.deepEqual(r, { ok: true });
      const vigueur = await enVigueur(A, s.id);
      // La hausse d'abord : ses prix deviennent les siens, le devis ne les emporte pas.
      // Le retrait d'abord : le prix tapé revient, la hausse ne trouve plus ceux qu'il a vus.
      const hausseDAbord = ["Cyprès|13.20|10.00", "Pin|33.00|"];
      const retraitDAbord = ["Cyprès|10.00|"];
      assert.ok(
        JSON.stringify(vigueur) === JSON.stringify(hausseDAbord) || JSON.stringify(vigueur) === JSON.stringify(retraitDAbord),
        `essai ${i} : ${JSON.stringify(vigueur)}`
      );
    }
  });

  await test("un prix changé et augmenté en même temps : un seul gagne, jamais deux prix", async () => {
    for (let i = 0; i < 10; i++) {
      const s = await creerSociete(A, "fournisseur", `Jardinerie course ${i}`);
      await taper(s.id, "Sécateur", "pièce", "20");
      const p = await vivant(A, s.id, "Sécateur");
      const [c, h] = await Promise.all([changerPrixAction(p.id, "25"), augmenterLesPrixAction(s.id, [p.id], "10")]);
      const vigueur = await enVigueur(A, s.id);
      assert.equal(vigueur.length, 1, `essai ${i} : ${JSON.stringify(vigueur)}`);
      const gagnant = vigueur[0];
      if (gagnant === "Sécateur|25.00|20.00") assert.deepEqual(h, { ok: true, augmentes: 0 });
      else {
        assert.equal(gagnant, "Sécateur|22.00|20.00", `essai ${i}`);
        assert.deepEqual(c, { ok: false, raison: "Ce prix n’existe plus." });
      }
    }
  });

  await test("un prix d'un devis changé pendant que ce devis se retire, dix fois : ni blocage, ni deux prix", async () => {
    for (let i = 0; i < 10; i++) {
      const s = await creerSociete(A, "fournisseur", `Pépinière retrait ${i}`);
      await taper(s.id, "Noisetier", "pièce", "8");
      const d = await devisRecu(A, s.id, `Devis retrait ${i}`);
      await prendre(d, [{ designation: "Noisetier", unite: "pièce", prixHt: "9.00" }]);
      const p = await vivant(A, s.id, "Noisetier");
      const [c, r] = await Promise.all([changerPrixAction(p.id, "11"), retirerDevisRecuAction(d)]);
      assert.deepEqual(r, { ok: true }, `essai ${i} : le retrait a échoué`);
      const vigueur = await enVigueur(A, s.id);
      // Le changement d'abord : le prix devient le sien, et reste, barré sur le prix tapé.
      // Le retrait d'abord : le prix tapé revient, et le changement ne trouve plus sa ligne.
      if (c.ok) assert.deepEqual(vigueur, ["Noisetier|11.00|8.00"], `essai ${i}`);
      else {
        assert.deepEqual(c, { ok: false, raison: "Ce prix n’existe plus." }, `essai ${i}`);
        assert.deepEqual(vigueur, ["Noisetier|8.00|"], `essai ${i}`);
      }
    }
  });

  await test("une étiquette reprise pendant que son ancien prix se retire, dix fois : elle le remplace ou s'ajoute ; jamais deux prix, jamais « Réessayez »", async () => {
    const issues = new Set<string>();
    for (let i = 0; i < 10; i++) {
      const s = await creerSociete(A, "fournisseur", `Pépinière étiquette ${i}`);
      const laurier = { nom: "Laurier C5L", reference: `LAU-${i}` };
      assert.deepEqual(await ajouterLEtiquetteAction(s.id, laurier, "12"), { ok: true });
      const p = await vivant(A, s.id, "Laurier C5L");
      const [e, r] = await Promise.all([ajouterLEtiquetteAction(s.id, laurier, "14"), retirerPrixAction(p.id)]);
      const vigueur = await enVigueur(A, s.id);
      if (e.ok && r.ok) {
        // Les deux ont passé : le retrait d'abord, puis l'étiquette, qui ne trouvait plus l'ancien.
        assert.deepEqual(vigueur, ["Laurier C5L|14.00|"], `essai ${i}`);
        issues.add("retrait puis ajout");
      } else if (e.ok) {
        // L'étiquette d'abord : l'ancien est remplacé, barré, et le retrait ne le trouve plus.
        assert.deepEqual(r, { ok: false, raison: "Ce prix n’existe plus." }, `essai ${i}`);
        assert.deepEqual(vigueur, ["Laurier C5L|14.00|12.00"], `essai ${i}`);
        issues.add("remplacé");
      } else {
        assert.fail(`essai ${i} : l'étiquette est refusée (${JSON.stringify(e)}), le prix est perdu`);
      }
    }
    console.log(`     (issues vues : ${[...issues].join(", ")})`);
  });

  // La revue du 28 décembre 2026 : une ligne dont l'ancien prix part pendant
  // qu'elle le remplace était comptée refusée, et l'étiquette répondait
  // « Réessayez ». Ici sans hasard : l'ancien est tenu, l'étiquette l'attend,
  // puis il part.
  await test("une étiquette dont l'ancien prix part pendant qu'elle le remplace s'ajoute, sans « Réessayez »", async () => {
    const s = await creerSociete(A, "fournisseur", "Pépinière tenue");
    const laurier = { nom: "Laurier C5L", reference: "LAU-TENU" };
    assert.deepEqual(await ajouterLEtiquetteAction(s.id, laurier, "12"), { ok: true });
    const ancien = await vivant(A, s.id, "Laurier C5L");
    const tenue = await proprietaire.connect();
    try {
      await tenue.query("BEGIN");
      await tenue.query("SELECT set_config('app.entreprise_id', $1, true)", [A.entrepriseId]);
      await tenue.query("SELECT id FROM prix_achat WHERE id = $1 FOR UPDATE", [ancien.id]);
      const etiquette = ajouterLEtiquetteAction(s.id, laurier, "14");
      // L'étiquette a lu ses prix, et attend l'ancien pour le remplacer.
      const attend = async () => (await pool.query<{ n: number }>("SELECT count(*)::int AS n FROM pg_stat_activity WHERE wait_event_type = 'Lock' AND datname = current_database()")).rows[0]!.n > 0;
      for (let t = 0; !(await attend()); t++) {
        assert.ok(t < 200, "l'étiquette n'attend jamais l'ancien : le cas ne mesure rien");
        await new Promise((r) => setTimeout(r, 25));
      }
      await tenue.query("UPDATE prix_achat SET deleted_at = now() WHERE id = $1", [ancien.id]);
      await tenue.query("COMMIT");
      assert.deepEqual(await etiquette, { ok: true });
    } finally {
      tenue.release();
    }
    assert.deepEqual(await enVigueur(A, s.id), ["Laurier C5L|14.00|"]);
  });

  await test("un devis pris pendant une hausse, dix fois : chaque ligne prise ou dite refusée, jamais deux prix pour un article", async () => {
    for (let i = 0; i < 10; i++) {
      const s = await creerSociete(A, "fournisseur", `Pépinière prise ${i}`);
      await taper(s.id, "Fusain", "pièce", "6");
      const d = await devisRecu(A, s.id, `Devis prise ${i}`);
      const ids = (await prixEnBase(A, s.id)).map((p) => p.id);
      const [h, pris] = await Promise.all([
        augmenterLesPrixAction(s.id, ids, "10"),
        accepterLignesDuDevisAction(d, [{ designation: "Fusain", unite: "pièce", prixHt: "7.00" }]),
      ]);
      assert.ok(h.ok, `essai ${i} : hausse refusée`);
      assert.ok(pris.ok, `essai ${i} : prise refusée`);
      const vigueur = await enVigueur(A, s.id);
      assert.equal(vigueur.length, 1, `essai ${i} : ${JSON.stringify(vigueur)}`);
      if (pris.ajoutes === 0) assert.deepEqual(pris.refuses, 1, `essai ${i} : une ligne perdue sans être dite`);
    }
  });

  // ── Ce que B peut faire aux prix de A ───────────────────────────────────
  await test("un autre patron ne change ni n'augmente les prix de A, même avec leurs identifiants", async () => {
    const [s] = await sousLEntreprise<{ id: string }>(A, `SELECT id FROM societes_achat WHERE nom = 'Pépinière du Val'`);
    const avant = await prixEnBase(A, s.id);
    const ids = avant.filter((p) => !p.retire).map((p) => p.id);
    jouerEn(B);
    try {
      assert.deepEqual(await changerPrixAction(ids[0], "1"), { ok: false, raison: "Ce prix n’existe plus." });
      assert.deepEqual(await augmenterLesPrixAction(s.id, ids, "50"), { ok: false, raison: "Cette société n’existe plus." });
      assert.deepEqual(await ajouterLEtiquetteAction(s.id, photinia, "1"), { ok: false, raison: "Cette société n’existe plus." });
    } finally {
      jouerEn(A);
    }
    assert.deepEqual(await prixEnBase(A, s.id), avant);
  });

  await test("rien n'est passé ailleurs : la société témoin de A et celle de B, à l'identique", async () => {
    assert.deepEqual(await prixEnBase(A, temoin.id), temoinAvant);
    assert.deepEqual(await prixEnBase(B, chezB.id), chezBAvant);
  });

  delete process.env.AUTH_TEST_UTILISATEUR_ID;
  console.log(`\n${passed} réussi(s), ${failed} échoué(s).`);
  await proprietaire.end();
  await pool.end();
  await fermerLimiteur();
  if (failed > 0) process.exit(1);
}

main().catch(async (e) => {
  console.error(e);
  process.exit(1);
});
