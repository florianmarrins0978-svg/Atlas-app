// LE VOCABULAIRE PART AVANT L'ÉCOUTE.
//
// **Sa colère du 28 août 2026 :** *« je lui ai dit désherbage mais il comprend
// mal, il m'énerve »* — la dictée écrivait « herbages ».
//
// Atlas connaissait pourtant son vocabulaire, mais ne s'en servait qu'APRÈS,
// pour relire le texte. Une connaissance qui arrive après le mot mal entendu
// n'a jamais servi à rien.

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { construireIndiceDictee, MAX_MOTS_INDICE, MOTS_DU_METIER } from "../src/lib/vocabulaire-dictee";
import { indicePourDictee } from "../src/server/ai/indice-dictee";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import { ajouterMot, creerEntree, listerCartes } from "../src/server/repositories/mots-catalogue";
import { poserPrixGrille } from "../src/server/repositories/grille-prix";
import { ajouterPrixAchat, creerSociete } from "../src/server/repositories/fournisseurs-partenaires";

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

const pg = new Pool({ connectionString: process.env.DATABASE_URL });

async function main() {
  console.log("=== Le vocabulaire de la dictée ===\n");

  await test("LE MOT QU'IL A DIT Y EST — « désherbage », celui qui l'a énervé", async () => {
    const indice = construireIndiceDictee();
    assert.match(indice, /désherbage/i, "le mot de sa colère du 28 août n'est pas soufflé");
  });

  await test("SES MOTS S'ÉCRIVENT EN DERNIER, là où Whisper écoute", async () => {
    // Whisper ne garde que la FIN de l'indice (223 jetons). Ce contrôle
    // exigeait l'inverse jusqu'au 16 décembre 2026 : ses mots en tête, donc
    // les premiers à tomber dès que l'indice débordait, et il débordait
    // toujours (282 jetons sans une seule de ses cartes).
    const indice = construireIndiceDictee(["Rabattage de charmille"]);
    const sien = indice.indexOf("Rabattage de charmille");
    const commun = indice.indexOf("désherbage");
    assert.ok(sien >= 0, "son mot n'est pas dans l'indice");
    assert.ok(sien > commun, "son mot passe AVANT le fond de langue : Whisper le coupera le premier");
    assert.ok(indice.endsWith("Rabattage de charmille."), `l'indice ne finit pas par son mot : « …${indice.slice(-60)} »`);
  });

  await test("Un mot dit deux fois n'occupe pas deux places", async () => {
    const indice = construireIndiceDictee(["désherbage", "Désherbage", "  désherbage  "]);
    assert.equal((indice.match(/désherbage/gi) ?? []).length, 1);
  });

  await test("L'INDICE EST BORNÉ, et son mot le plus important ferme la phrase", async () => {
    const beaucoup = Array.from({ length: 500 }, (_, i) => `motalui${i}`);
    const indice = construireIndiceDictee(beaucoup);
    const compte = indice.split(", ").length;
    assert.ok(compte <= MAX_MOTS_INDICE, `${compte} mots soufflés au lieu de ${MAX_MOTS_INDICE} au plus`);
    // Ce sont bien les SIENS qui restent, et le premier qu'il a donné est le
    // dernier écrit : c'est lui que Whisper entend à coup sûr.
    assert.ok(indice.endsWith("motalui0."), `« …${indice.slice(-40)} »`);
    assert.doesNotMatch(indice, new RegExp(MOTS_DU_METIER[MOTS_DU_METIER.length - 1]));
  });

  await test("SANS RIEN À LUI, l'indice existe quand même", async () => {
    // Sa première dictée doit marcher avant qu'il ait tapé le moindre mot dans
    // les Réglages : sinon la fonctionnalité ne sert qu'à qui l'a déjà nourrie.
    assert.ok(construireIndiceDictee([]).length > 50);
  });

  await test("EN BASE : ses mots à lui remontent dans l'indice", async () => {
    const marque = `Vocab-${randomUUID().slice(0, 8)}`;
    const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise(
      { nom: marque },
      { email: `${marque.toLowerCase()}@essai.local`, nom: "Patron" }
    );
    const ctx = { entrepriseId: entreprise.id, utilisateurId };

    // **Cette suite ne s'appuie sur AUCUNE donnée de démonstration.** Elle
    // dépendait du catalogue partagé — donc du jeu de démonstration —, et
    // rougissait dès qu'il était vide.
    //
    // **Ce qui l'a révélé était ma propre faute, et elle mérite d'être écrite :**
    // une batterie tournait en fond pendant que je rejouais ces suites à la
    // main. Elle vide la base (`nettoyerBase`), et mes suites accusaient alors
    // du code sain — « l'utilisateur n'est pas membre de l'entreprise ». C'est
    // exactement ce que `CLAUDE.md` §5 interdit : *la batterie est une machine
    // à un seul occupant*. Une demi-heure à soupçonner du code juste, pour la
    // deuxième fois dans ce dépôt.
    //
    // Le contrôle en sort meilleur quand même : il crée son entrée, comme le
    // patron le ferait, et ne dépend plus de rien.
    const entree = await creerEntree(ctx, { famille: "prestation", nom: `Rabattage ${marque}` });
    assert.equal(entree.ok, true, "l'entrée n'a pas pu être créée");
    if (!entree.ok) return;
    const cartes = await listerCartes(ctx, "prestation");
    const sienne = cartes.find((c) => c.nom === `Rabattage ${marque}`);
    assert.ok(sienne, "l'entrée créée n'est pas relue");
    const ajout = await ajouterMot(ctx, { entreeId: sienne!.id, famille: "prestation", mot: "rabattage sévère" });
    assert.equal(ajout.ok, true, "le mot n'a pas pu être ajouté");

    const indice = await indicePourDictee(ctx);
    assert.match(indice, /rabattage sévère/i, "le mot qu'il a appris à Atlas n'arrive pas au transcripteur");
    // Et le fond de langue est toujours là derrière.
    assert.match(indice, /désherbage/i);

    // **Les essences de SA grille de haie passent en dernier** (16 décembre
    // 2026) : « photinia » mal entendu créait une case « Fautigna ».
    await poserPrixGrille(ctx, "haie", "ml|Photinia", "15");
    const avecSaGrille = await indicePourDictee(ctx);
    assert.ok(avecSaGrille.endsWith("Photinia."), `l'essence de sa grille ne ferme pas l'indice : « …${avecSaGrille.slice(-60)} »`);
    assert.ok(avecSaGrille.indexOf("rabattage sévère") < avecSaGrille.indexOf("Photinia"));

    // **Ce qu'il achète chez ses fournisseurs s'entend aussi** (sa capture du
    // 28 décembre 2026) : « Nordman » s'écrivait « Norman », et la ligne ne
    // retrouvait plus ses sapins. Le mot de l'article seul, jamais sa taille ;
    // et rien de la main d'œuvre d'un partenaire.
    const gaec = await creerSociete(ctx, "fournisseur", "GAEC de la FONTAINE");
    await ajouterPrixAchat(ctx, gaec.id, { nom: "NORDMAN COUPE 150/175", unite: "u", prixHt: "21.00", tauxTva: null, source: "Tapé" });
    const pilou = await creerSociete(ctx, "partenaire", "Pilou");
    await ajouterPrixAchat(ctx, pilou.id, { nom: "Grutage lourd", unite: "h", prixHt: "90.00", tauxTva: null, source: "Tapé" });
    const avecSesAchats = await indicePourDictee(ctx);
    assert.match(avecSesAchats, /\bNordman\b/, "l'article de son fournisseur n'arrive pas au transcripteur");
    assert.doesNotMatch(avecSesAchats, /150\/175|COUPE/, "la taille de l'article prend la place de ses mots");
    assert.doesNotMatch(avecSesAchats, /Grutage/, "la main d'œuvre d'un partenaire n'est pas un article");
  });

  await pg.end();
  console.log(`\n${passed} test(s) réussi(s), ${failed} échec(s)`);
  if (failed > 0) process.exit(1);
}

main();
