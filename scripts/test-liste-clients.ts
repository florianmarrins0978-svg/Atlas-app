// La liste de ses clients — sa remarque du 17 août 2026 au soir.
//
// *« La catégorie client n'a pas été créée. »* La FICHE d'un client existait
// depuis la veille (arrangement B de la planche 66), mais elle ne s'atteignait
// que depuis un chantier : rien ne menait à SES clients.
//
// **Ce que cette suite tient, et qu'aucune suite navigateur ne verrait** : les
// suites navigateur servent sous un rôle qui TRAVERSE la RLS (`CLAUDE.md` §5).
// Or cette liste porte, ligne à ligne, le chiffre d'affaires de chaque client —
// c'est exactement la donnée qui ne doit jamais traverser d'une entreprise à
// l'autre.
//
// Le reste, dans l'ordre :
//
//   1. un client sans facture rend `null`, jamais « 0 € » — un zéro se lirait
//      comme un mauvais payeur (`CLAUDE.md` §4) ;
//   2. ce qui reste dû suit les règlements notés, par la même règle que le
//      relevé de TVA — deux calculs du même reste finiraient par se contredire ;
//   3. de A à Z, sur le nom sans civilité (27 septembre 2026) ;
//   4. un chantier supprimé ne pèse plus.

import assert from "node:assert/strict";
import { pool } from "../src/server/db/client";
import { nettoyerBase } from "./_test-db";
import { creerEntreprise } from "../src/server/repositories/entreprises";
import { creerChantier, planifierChantier, supprimerChantier } from "../src/server/repositories/chantiers";
import { creerClient } from "../src/server/repositories/clients";
import { ajouterLignePrix } from "../src/server/repositories/lignes-prix";
import { getOuCreerDevisBrouillon, envoyerDevis, mettreAJourEnTeteDevis } from "../src/server/repositories/devis";
import { terminerChantier, emettreFacture, getFacturePourChantier } from "../src/server/repositories/factures";
import { noterPaiement } from "../src/server/repositories/paiements-facture";
import { jourIso } from "../src/lib/jour";
import { listerFichesClients, chargerFicheClient } from "../src/server/repositories/fiche-client";

let echecs = 0;
async function essai(nom: string, verifier: () => Promise<void>) {
  try {
    await verifier();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}`);
    console.log(`    ${(e as Error).message}`);
  }
}

async function monterEntreprise(nom: string) {
  const { entreprise, utilisateurId } = await creerEntreprise(
    { nom },
    { email: `lc-${Math.random().toString(36).slice(2)}@essai.local`, nom: "Patron" }
  );
  return { utilisateurId, entrepriseId: entreprise.id };
}

/** Un chantier chiffré, facturé et émis — le parcours complet, comme le produit. */
async function chantierFacture(
  ctx: { utilisateurId: string; entrepriseId: string },
  clientId: string,
  nom: string,
  montant: string
) {
  const c = await creerChantier(ctx, { nom, clientId });
  await ajouterLignePrix(ctx, c.id, nom, montant);
  const devis = await getOuCreerDevisBrouillon(ctx, c.id);
  await envoyerDevis(ctx, devis.id);
  await terminerChantier(ctx, c.id);
  const f = await getFacturePourChantier(ctx, c.id);
  await emettreFacture(ctx, f!.facture.id);
  return { chantierId: c.id, factureId: f!.facture.id };
}

async function main() {
  console.log("=== La liste des clients ===\n");

  await essai("un client sans facture ne montre AUCUN montant, pas « 0 € »", async () => {
    await nettoyerBase();
    const ctx = await monterEntreprise("Essai liste");
    const client = await creerClient(ctx, { nom: "Mme Bracquemont" });
    await creerChantier(ctx, { nom: "Élagage à venir", clientId: client.id });

    const [vu] = await listerFichesClients(ctx);
    assert.ok(vu, "le client n'apparaît pas dans la liste");
    // **Un chantier ouvert n'est PAS « la dernière chose qui s'est produite ».**
    // Sa demande du 9 septembre 2026 : la ligne annonce ce que la FICHE
    // contient — un devis parti, une facture émise, une fiche envoyée. Un
    // chantier qui n'a rien produit ne se voit nulle part sur la fiche ;
    // l'annoncer recréerait le compte trompeur qu'on vient de retirer.
    assert.equal(vu.derniere, null, "un chantier sans document s'annonce quand même");
    assert.equal(vu.facture, null, "« 0 € » se lirait comme un client qui n'a rien rapporté");
    assert.equal(vu.du, null);
  });

  await essai("une facture émise et un règlement partiel donnent le reste dû", async () => {
    await nettoyerBase();
    const ctx = await monterEntreprise("Essai reste");
    const client = await creerClient(ctx, { nom: "M. Verrier" });
    const { factureId } = await chantierFacture(ctx, client.id, "Élagage", "1000.00");
    // **Le règlement est VÉRIFIÉ, pas supposé.** Première écriture, il était
    // daté de la veille de l'émission : `noterPaiement` le refusait poliment,
    // le test l'ignorait, et le cas rougissait en accusant le calcul du reste
    // dû — un contrôle qui accuse à tort coûte plus cher que pas de contrôle.
    // **Le jour se lit comme l'application le compte** (`jourIso`, à l'heure de
    // l'atelier), et non en UTC : la facture est émise avec l'un, le règlement
    // daté avec l'autre, et entre minuit et 2 h du matin les deux diffèrent
    // d'un jour. Le refus était alors juste — « daté d'avant la facture » — et
    // le rouge accusait le calcul du reste dû. Une nuit sur douze.
    const aujourdHui = jourIso(new Date());
    const regle = await noterPaiement(ctx, factureId, { date: aujourdHui, montant: "500.00", moyen: "virement" });
    assert.ok(regle.ok, `le règlement d'essai a été refusé : ${regle.ok ? "" : regle.raison}`);

    const [vu] = await listerFichesClients(ctx);
    assert.ok(vu);
    // Devis parti, chantier terminé, facture émise le même jour : c'est le
    // point le plus AVANCÉ du parcours qui se lit, jamais l'ordre d'arrivée en
    // base — celui-là ne promet rien.
    assert.equal(vu.derniere?.quoi, "Facture", `la ligne annonce « ${vu.derniere?.quoi} »`);
    assert.ok(vu.facture && Number(vu.facture) > 0, `rien n'est facturé (vu : ${vu.facture})`);
    assert.ok(
      vu.du && Number(vu.du) > 0 && Number(vu.du) < Number(vu.facture),
      `le reste dû doit être une part de ce qui est facturé (facturé ${vu.facture}, dû ${vu.du})`
    );
  });

  await essai("une entreprise ne voit JAMAIS les clients d'une autre", async () => {
    await nettoyerBase();
    const ctxA = await monterEntreprise("Maison A");
    const ctxB = await monterEntreprise("Maison B");
    const client = await creerClient(ctxA, { nom: "Mme Bracquemont" });
    await chantierFacture(ctxA, client.id, "Élagage", "1000.00");

    const chezB = await listerFichesClients(ctxB);
    assert.deepEqual(chezB, [], "B voit un client de A : c'est son chiffre d'affaires qui fuit");

    const chezA = await listerFichesClients(ctxA);
    assert.equal(chezA.length, 1, "A ne voit plus son propre client");
  });

  // Sa demande du 27 septembre 2026 : la liste va de A à Z, sur le nom SANS
  // sa civilité. Créés dans l'ordre inverse, pour que l'ordre d'insertion de
  // la base ne puisse pas passer pour un tri.
  await essai("de A à Z, sans compter Mr. ni Mme", async () => {
    await nettoyerBase();
    const ctx = await monterEntreprise("Essai ordre");
    const ledoux = await creerClient(ctx, { nom: "M. Ledoux" });
    const felicie = await creerClient(ctx, { nom: "Mme Félicie" });
    await creerClient(ctx, { nom: "Mme Aubry" });
    await chantierFacture(ctx, ledoux.id, "Haie", "300.00");
    await chantierFacture(ctx, felicie.id, "Élagage", "800.00");

    const liste = await listerFichesClients(ctx);
    assert.deepEqual(
      liste.map((c) => c.nom),
      ["Mme Aubry", "Mme Félicie", "M. Ledoux"],
      "la liste n'est pas rangée de A à Z sur le nom sans civilité"
    );
  });

  // ── Un chantier à venir, sa capture du 26 septembre 2026 ──────────────────
  //
  // *« Pourquoi il y a un plus ancien ? »* Balba, devis du 20 septembre, trônait
  // en tête de sa liste sous « PLUS ANCIEN ». Son chantier était planifié après
  // le jour même : la date à venir passait pour la plus récente, et la bande
  // ne sachant pas nommer un écart négatif, elle le jetait dans « plus ancien ».
  // Sa décision (B) : la liste se range sur le dernier jour DÉJÀ PASSÉ.
  await essai("un chantier planifié à venir ne range pas son client dans le futur", async () => {
    await nettoyerBase();
    const ctx = await monterEntreprise("Essai à venir");
    const client = await creerClient(ctx, { nom: "Balba" });
    const c = await creerChantier(ctx, { nom: "Taille à venir", clientId: client.id });
    await ajouterLignePrix(ctx, c.id, "Taille", "400.00");
    const devis = await getOuCreerDevisBrouillon(ctx, c.id);
    await envoyerDevis(ctx, devis.id);
    const dans = new Date();
    dans.setDate(dans.getDate() + 40);
    await planifierChantier(ctx, c.id, jourIso(dans));

    const aujourdHui = jourIso(new Date());
    const [vu] = await listerFichesClients(ctx);
    assert.ok(vu && vu.dernierJour, "le client n'a pas de jour de rangement");
    assert.ok(
      vu.dernierJour <= aujourdHui,
      `la liste range Balba au ${vu.dernierJour}, après aujourd'hui (${aujourdHui}) : il remonte en tête sous « plus ancien »`
    );
  });

  // ── Le lieu, sa remarque du 3 septembre 2026 ──────────────────────────────
  //
  // *« J'ai vingt et un clients, dont QUATRE qui s'appellent Martins.
  // Aujourd'hui la ligne ne montre que le nom et des comptes : rien ne me dit
  // lequel c'est. »*
  //
  // La colonne existait, la fiche l'affichait, et cette requête-ci ne la
  // chargeait pas : le seul écran où quatre noms identiques se côtoient était
  // aussi le seul à ne pas savoir les distinguer.
  await essai("l'adresse voyage jusqu'à la liste — c'est elle qui sépare quatre Martins", async () => {
    await nettoyerBase();
    const ctx = await monterEntreprise("Essai lieu");
    await creerClient(ctx, { nom: "M. Martins", adresse: "10 rue d'Enfer, Nantes" });
    await creerClient(ctx, { nom: "M. Martins", adresse: "4 allée des Chênes, Vertou" });
    // **Un client sans adresse est un état NORMAL**, pas une donnée manquante :
    // saisi à la volée, il n'a pas eu droit à un appui de plus. La liste doit le
    // rendre tel quel plutôt que d'inventer un lieu (`CLAUDE.md` §4).
    await creerClient(ctx, { nom: "Mme Sans-Lieu" });

    const liste = await listerFichesClients(ctx);
    const lieux = liste.map((c) => c.adresse).sort();
    assert.deepEqual(
      lieux,
      ["10 rue d'Enfer, Nantes", "4 allée des Chênes, Vertou", null].sort(),
      `la liste ne porte pas les adresses attendues : ${JSON.stringify(lieux)}`
    );

    const martins = liste.filter((c) => c.nom === "M. Martins");
    assert.equal(martins.length, 2);
    assert.notEqual(
      martins[0].adresse,
      martins[1].adresse,
      "deux clients du même nom rendent le même lieu : rien ne les distingue à l'écran"
    );
  });

  await essai("un chantier supprimé ne laisse rien derrière lui", async () => {
    await nettoyerBase();
    const ctx = await monterEntreprise("Essai retrait");
    const client = await creerClient(ctx, { nom: "M. Bernard" });
    const c = await creerChantier(ctx, { nom: "Abattage", clientId: client.id });
    await supprimerChantier(ctx, c.id);

    const [vu] = await listerFichesClients(ctx);
    assert.ok(vu, "le client disparaît alors qu'il existe toujours");
    // **Le client RESTE, et c'est voulu** : un chantier retiré n'efface pas la
    // personne. Ce qui doit disparaître, c'est ce que ce chantier annonçait.
    assert.equal(vu.derniere, null, "un chantier retiré pèse encore dans la liste");
    assert.equal(vu.facture, null);
  });

  await essai("un devis parti se lit sur la ligne, avec son jour", async () => {
    await nettoyerBase();
    const ctx = await monterEntreprise("Essai devis");
    const client = await creerClient(ctx, { nom: "Mme Lelièvre" });
    const c = await creerChantier(ctx, { nom: "Taille", clientId: client.id });
    await ajouterLignePrix(ctx, c.id, "Taille de haie", "300.00");
    const d = await getOuCreerDevisBrouillon(ctx, c.id);
    await envoyerDevis(ctx, d.id);

    const [vu] = await listerFichesClients(ctx);
    assert.ok(vu);
    assert.equal(vu.derniere?.quoi, "Devis");
    // **Le JOUR compte autant que le mot** : « Devis » sans date ne dit pas si
    // c'est de la semaine dernière ou de l'an dernier, et c'est exactement ce
    // qu'il vient chercher sur cette ligne.
    assert.match(vu.derniere?.jour ?? "", /^\d{4}-\d{2}-\d{2}$/, "le jour du devis manque");
  });

  // ── LA LOUPE DE VOS CLIENTS — sa demande du 28 octobre 2026 ─────────────
  //
  // *« Rajouter la loupe pour faire une recherche par nom ou montant. »* La
  // liste porte donc les pièces de chaque client, et **ce sont celles de sa
  // fiche** : la loupe annonce un devis qu'on retrouve en ouvrant.
  await essai("chaque client porte les devis et factures de sa fiche, titres et montants compris", async () => {
    await nettoyerBase();
    const ctx = await monterEntreprise("Essai loupe");
    const client = await creerClient(ctx, { nom: "Mme Costa" });
    const c = await creerChantier(ctx, { nom: "Haie", clientId: client.id });
    await ajouterLignePrix(ctx, c.id, "Taille de haie", "1150.00");
    const v1 = await getOuCreerDevisBrouillon(ctx, c.id);
    await mettreAJourEnTeteDevis(ctx, v1.id, { titre: "Taille de haie de thuyas" });
    await envoyerDevis(ctx, v1.id);
    // Une révision renvoyée sous le même numéro : UNE pièce, la dernière.
    const v2 = await getOuCreerDevisBrouillon(ctx, c.id);
    await envoyerDevis(ctx, v2.id);
    await terminerChantier(ctx, c.id);
    const f = await getFacturePourChantier(ctx, c.id);
    await emettreFacture(ctx, f!.facture.id);

    const [vu] = await listerFichesClients(ctx);
    const fiche = await chargerFicheClient(ctx, client.id);
    const forme = (p: { id: string; titre: string; objet?: string | null; montant?: string | null; href: string }) =>
      `${p.id} ${p.titre} ${p.objet ?? "-"} ${p.montant ?? "-"} ${p.href}`;
    const surLaFiche = [...fiche!.pieces.devis, ...fiche!.pieces.factures].map(forme).sort();
    assert.deepEqual(vu.pieces.map(forme).sort(), surLaFiche, "la liste ne porte pas les pièces que la fiche montre");
    assert.equal(vu.pieces.filter((p) => p.href.startsWith("/api/devis/")).length, 1, "une révision fait deux pièces");
    assert.ok(vu.pieces.some((p) => p.objet === "Taille de haie de thuyas" && p.montant === "1380.00"), "le titre ou le TTC manque");
  });

  await essai("la loupe d'une entreprise ne trouve JAMAIS une pièce d'une autre", async () => {
    await nettoyerBase();
    const ctxA = await monterEntreprise("Maison A");
    const ctxB = await monterEntreprise("Maison B");
    const deA = await creerClient(ctxA, { nom: "Mme Costa" });
    const deB = await creerClient(ctxB, { nom: "Mme Costa" });
    await chantierFacture(ctxA, deA.id, "Élagage", "1000.00");
    await chantierFacture(ctxB, deB.id, "Élagage", "900.00");
    const chezA = await listerFichesClients(ctxA);
    const montants = chezA.flatMap((c) => c.pieces.map((p) => p.montant));
    assert.deepEqual(montants.sort(), ["1200.00", "1200.00"], `A lit les montants : ${montants.join(", ")}`);
  });

  console.log(`\n${echecs === 0 ? "✅" : "❌"} La liste des clients — ${echecs} échec(s).`);
  await pool.end();
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end().catch(() => undefined);
  process.exit(1);
});
