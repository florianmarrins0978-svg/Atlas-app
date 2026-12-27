/**
 * SON MÉTIER, EN BASE et sous `atlas_app` — ses réponses du 27 décembre 2026 :
 * *« Mets-le à la création du compte et mets un bandeau déroulant avec
 * paysagiste, élagueur, jardinier et tu mets tous les autres métiers
 * artisans »*, puis *« Je veux des teste en base réel pour vérifier avec
 * plusieurs situation que tout fonctionne et rien n'ai passer ailleurs »*.
 *
 * **Ce que la règle pure ne peut pas dire** (`test-metiers.ts`,
 * `test-hivernage.ts`) : que les deux portes qui écrivent la colonne,
 * la création du compte (`creerSonCompte`) et Mon entreprise
 * (`mettreAJourEntreprise`), l'écrivent vraiment, refusent ce que la liste
 * ignore sans rien créer ni rien changer, ne touchent qu'à leur entreprise,
 * et que la fiche d'un client, composée comme son écran la compose, perde sa
 * ligne chez un plombier sans perdre la question qu'un devis accepté pose.
 *
 *   A. la création du compte, avec, sans, passé, avec des blancs, refusé ;
 *   B. Mon entreprise : choisir, changer, vider, ne pas toucher, refuser ;
 *   C. deux entreprises : chacune son métier, aucune écriture de l'une ne touche l'autre ;
 *   D. la fiche : un devis accepté d'arrosage automatique, sous trois métiers ;
 *   E. les comptes d'avant (`creerEntreprise`) : rien de choisi, la ligne reste ;
 *   F. son export emporte son métier.
 *
 * **N'efface rien** : des comptes de plus, à des adresses neuves, sans
 * `nettoyerBase`.
 *
 *   npx tsx scripts/test-metier-db.ts   (base montée : `source scripts/monter-base-locale.sh`)
 */
import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import { pool, db } from "../src/server/db/client";
import { users } from "../src/server/db/schema";
import { creerSonCompte, type SaisieCompte } from "../src/server/repositories/creation-compte";
import { creerEntreprise, getEntreprise, mettreAJourEntreprise, MetierInconnuError } from "../src/server/repositories/entreprises";
import { creerClient } from "../src/server/repositories/clients";
import { creerChantier } from "../src/server/repositories/chantiers";
import { ajouterLignePrix } from "../src/server/repositories/lignes-prix";
import { getOuCreerDevisBrouillon, envoyerDevis } from "../src/server/repositories/devis";
import { creerEnvoi, enregistrerReponse } from "../src/server/repositories/envois-devis";
import { etatHivernageDuClient } from "../src/server/repositories/hivernage";
import { exporterEntreprise } from "../src/server/repositories/export-entreprise";
import { ceQueLaFicheDit, porteDeLHivernage } from "../src/lib/hivernage";
import { ajouterJours, versJourIso } from "../src/lib/disponibilites";
import { SIGNATURE_ESSAI } from "./_signature-essai";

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

const adresse = (qui: string) => `metier-${qui}-${Date.now()}-${Math.random().toString(36).slice(2)}@atlas.test`;

/** Ce que la porte envoie, le métier mis à part. */
function saisie(email: string, metier: string | undefined): SaisieCompte {
  return {
    civilite: "mme",
    prenom: "Camille",
    nom: "Perret",
    email,
    motDePasse: "chene-tilleul-08-bandeau",
    entreprise: "Perret Paysage",
    forme: "EI",
    tva: "franchise",
    metier,
  };
}

/** Le métier que SON écran lit : sous son entreprise, par la RLS. */
async function sonMetier(ctx: { utilisateurId: string; entrepriseId: string }) {
  const e = await getEntreprise(ctx);
  assert.ok(e, "l'entreprise ne se relit pas sous son propre contexte");
  return e.metier;
}

async function compteNe(metier: string | undefined) {
  const r = await creerSonCompte(saisie(adresse("porte"), metier));
  assert.ok(r.ok, `la création a été refusée : ${JSON.stringify(r)}`);
  return { utilisateurId: r.utilisateurId, entrepriseId: r.entrepriseId };
}

async function contexte(suffixe: string) {
  const { entreprise, utilisateurId } = await creerEntreprise({ nom: `Atelier ${suffixe}` }, { email: adresse(suffixe) });
  return { utilisateurId, entrepriseId: entreprise.id };
}

// Un mardi de mars : le devis part, le client répond, bien avant la saison.
const MARDI = new Date("2026-03-03T09:00:00Z");
const PROPOSEE = versJourIso(ajouterJours(MARDI, 21));

/** Un devis d'arrosage automatique, accepté par son lien : le vrai parcours. */
async function devisDArrosageAccepte(ctx: { utilisateurId: string; entrepriseId: string }, clientId: string) {
  const libelle = "Pose d'un arrosage automatique enterré, 4 turbines";
  const c = await creerChantier(ctx, { nom: "Le jardin", clientId });
  await ajouterLignePrix(ctx, c.id, libelle, "2400.00");
  const d = await getOuCreerDevisBrouillon(ctx, c.id);
  await envoyerDevis(ctx, d.id);
  const envoi = await creerEnvoi(ctx, { chantierId: c.id, devisId: d.id, canal: "sms", datesProposees: [PROPOSEE], contenuDevis: libelle }, MARDI);
  const r = await enregistrerReponse(envoi.jeton, { decision: "accepte", signature: SIGNATURE_ESSAI, dateRetenue: PROPOSEE }, MARDI);
  assert.equal(r.succes, true, `l'accord du client a été refusé : ${JSON.stringify(r)}`);
}

async function main() {
  console.log("A. La création du compte");
  await cas("« Élagueur » choisi : il est en base, relu sous son entreprise", async () => {
    assert.equal(await sonMetier(await compteNe("Élagueur")), "Élagueur");
  });
  await cas("la question passée (rien d'envoyé) : rien de choisi", async () => {
    assert.equal(await sonMetier(await compteNe(undefined)), null);
  });
  await cas("« Passer » (une réponse vide) : rien de choisi, jamais une chaîne vide", async () => {
    assert.equal(await sonMetier(await compteNe("")), null);
  });
  await cas("des blancs autour du nom : le nom de la liste", async () => {
    assert.equal(await sonMetier(await compteNe("  Plombier ")), "Plombier");
  });
  await cas("« Autre métier » : une réponse, gardée telle quelle", async () => {
    assert.equal(await sonMetier(await compteNe("Autre métier")), "Autre métier");
  });
  await cas("un nom que la liste ignore : refusé, et aucun compte ne se crée", async () => {
    const email = adresse("refuse");
    const r = await creerSonCompte(saisie(email, "Astronaute"));
    assert.equal(r.ok, false, "un métier hors liste a créé un compte");
    assert.ok(!r.ok && /métier/.test(r.refus), `le refus ne dit pas pourquoi : ${JSON.stringify(r)}`);
    const [personne] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    assert.equal(personne, undefined, "le refus a laissé un utilisateur en base");
  });

  console.log("B. Mon entreprise");
  const mon = await contexte("mon-entreprise");
  await cas("choisir « Plombier » : écrit, le nom de l'entreprise n'a pas bougé", async () => {
    await mettreAJourEntreprise(mon, { metier: "Plombier" });
    assert.equal(await sonMetier(mon), "Plombier");
    assert.equal((await getEntreprise(mon))?.nom, "Atelier mon-entreprise");
  });
  await cas("changer pour « Élagueur » : le dernier choix l'emporte", async () => {
    await mettreAJourEntreprise(mon, { metier: "Élagueur" });
    assert.equal(await sonMetier(mon), "Élagueur");
  });
  await cas("un autre réglage enregistré : le métier ne bouge pas", async () => {
    await mettreAJourEntreprise(mon, { telephone: "0612345678" });
    assert.equal(await sonMetier(mon), "Élagueur");
  });
  await cas("un nom hors liste : refusé, et le métier d'avant reste", async () => {
    await assert.rejects(() => mettreAJourEntreprise(mon, { metier: "Astronaute" }), MetierInconnuError);
    assert.equal(await sonMetier(mon), "Élagueur");
  });
  // Aucun écran ne l'envoie aujourd'hui (le bandeau n'offre que des noms) ;
  // la porte du dépôt, elle, peut le recevoir, et vide n'est pas un refus.
  await cas("une valeur vide revient à « pas répondu »", async () => {
    await mettreAJourEntreprise(mon, { metier: "" });
    assert.equal(await sonMetier(mon), null);
  });

  console.log("C. Deux entreprises");
  // **La table `entreprises` n'a pas de RLS** (audit d'octobre 2026,
  // `docs/audit-2026-10-etape-2.md`, toujours ouvert) : vue sous le contexte de
  // A, la ligne de B se lit et s'écrit. L'isolation du métier tient donc au
  // filtre que chaque fonction du dépôt pose sur son entreprise, et c'est lui
  // qu'on éprouve ici, par les deux portes qui lisent et écrivent la colonne.
  const a = await contexte("a");
  const b = await contexte("b");
  await cas("chacune son métier, relu par sa propre porte", async () => {
    await mettreAJourEntreprise(a, { metier: "Plombier" });
    await mettreAJourEntreprise(b, { metier: "Jardinier" });
    assert.equal(await sonMetier(a), "Plombier");
    assert.equal(await sonMetier(b), "Jardinier");
  });
  await cas("une écriture de A, même refusée, ne touche jamais B", async () => {
    await mettreAJourEntreprise(a, { metier: "Maçon" });
    await assert.rejects(() => mettreAJourEntreprise(a, { metier: "Astronaute" }), MetierInconnuError);
    await mettreAJourEntreprise(a, { telephone: "0611111111" });
    assert.equal(await sonMetier(a), "Maçon");
    assert.equal(await sonMetier(b), "Jardinier");
  });

  console.log("D. La fiche d'un client au devis d'arrosage automatique accepté");
  const fiche = await contexte("fiche");
  const client = await creerClient(fiche, { nom: "Mme Lemoine" });
  await devisDArrosageAccepte(fiche, client.id);
  const jour = "2026-10-20";
  const laFiche = async () => {
    const etat = await etatHivernageDuClient(fiche, client.id);
    assert.ok(etat, "l'état d'hivernage du client ne se lit pas");
    return { porte: porteDeLHivernage(etat, await sonMetier(fiche)), carte: ceQueLaFicheDit(etat, jour) };
  };
  await cas("rien de choisi : la ligne, et sa question sait l'arrosage", async () => {
    const { porte, carte } = await laFiche();
    assert.deepEqual(porte, { mot: "Ajouter son hivernage", question: { genre: "question-hivernage", arrosageSu: true } });
    assert.deepEqual(carte, { genre: "question-hivernage", arrosageSu: true });
  });
  await cas("plombier : plus de ligne, mais la carte pose quand même la question", async () => {
    await mettreAJourEntreprise(fiche, { metier: "Plombier" });
    const { porte, carte } = await laFiche();
    assert.equal(porte, null);
    assert.deepEqual(carte, { genre: "question-hivernage", arrosageSu: true });
  });
  await cas("paysagiste : la ligne revient", async () => {
    await mettreAJourEntreprise(fiche, { metier: "Paysagiste" });
    const { porte } = await laFiche();
    assert.equal(porte?.mot, "Ajouter son hivernage");
  });

  console.log("E. Les comptes d'avant");
  await cas("une entreprise posée hors de la porte : rien de choisi, la ligne reste", async () => {
    const avant = await contexte("avant");
    assert.equal(await sonMetier(avant), null);
    const c = await creerClient(avant, { nom: "M. Garnier" });
    const etat = await etatHivernageDuClient(avant, c.id);
    assert.ok(etat);
    assert.equal(porteDeLHivernage(etat, await sonMetier(avant))?.mot, "Ajouter son hivernage");
  });

  console.log("F. Son export");
  await cas("son métier part dans son export", async () => {
    const e = await exporterEntreprise(a);
    assert.equal(e.tables.entreprises.length, 1);
    assert.equal(e.tables.entreprises[0].metier, "Maçon");
  });

  await pool.end();
  if (echecs > 0) {
    console.error(`\n❌ ${echecs} échec(s).`);
    process.exit(1);
  }
  console.log("\n✓ Son métier tient, en base.");
}

main().catch(async (e) => {
  console.error(e);
  await pool.end();
  process.exit(1);
});
