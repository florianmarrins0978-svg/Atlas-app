// UNE LIGNE DE DEVIS NE PREND PAS UN NOMBRE QU'AUCUN ÉCRAN N'ENVOIE.
//
// **Audit du 26 octobre 2026, scénario de l'argent.** Le serveur recalcule le
// montant d'une ligne depuis sa quantité et son prix, et la base fige le devis
// une fois émis. Restait la requête forgée : un prix négatif retirait de
// l'argent au devis sans passer par la remise, un nombre démesuré faisait une
// erreur 500 au lieu d'un refus. Le dépôt les refuse avant d'écrire.

import assert from "node:assert/strict";
import { pool } from "../src/server/db/client";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import { ajouterLignePrix, listerLignesPrix, modifierLignePrix, NombreDeLigneRefuseError } from "../src/server/repositories/lignes-prix";
import { lireLeNombreDeLigne, lireLeNombreTape, nombreDeLigneLu } from "../src/lib/montant-ecrivable";
import { appliquerRetouchesAction, majLigneAction } from "../src/app/chantiers/[id]/devis-complet/actions";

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

async function main() {
  console.log("=== Les nombres d'une ligne de devis ===\n");

  await essai("la règle : positif, lisible, borné ; les décimales de l'écran passent", () => {
    for (const ok of ["0", "0.00", "17.50", "0,125", "1 250", "99999999.99"]) assert.notEqual(nombreDeLigneLu(ok), null, ok);
    for (const ko of ["-1", "-0.01", "abc", "", "Infinity", "1e12", "100000000"]) assert.equal(nombreDeLigneLu(ko), null, ko);
  });

  await essai("la règle dit pourquoi elle refuse, et rend la même valeur que `nombreDeLigneLu`", () => {
    // La facture le dit à l'écran (« ne se tape pas en négatif ») : la raison
    // vient de la règle, jamais d'une seconde lecture du signe.
    const pourquoi = (brut: string) => {
      const lu = lireLeNombreDeLigne(brut);
      return lu.ok ? lu.valeur : lu.pourquoi;
    };
    assert.deepEqual(
      ["-1", "-0,01", "abc", "", "100000000", "99999999.99", "1 250", "0,125"].map(pourquoi),
      ["negatif", "negatif", "illisible", "illisible", "demesure", "99999999.99", nombreDeLigneLu("1 250"), nombreDeLigneLu("0,125")]
    );
  });

  // **Une seule rédaction du refus, pour le devis et la facture** (sa demande
  // du 17 décembre 2026 : « Un prix négatif doit être refusé et pas
  // affiché »). Le devis refusait sans phrase, la facture avait la sienne.
  await essai("la phrase du refus nomme la case, et cite ce qui ne se lit pas", () => {
    const raison = (brut: string, quoi: "un prix" | "une quantité" | "un montant") => {
      const lu = lireLeNombreTape(brut, quoi, "sur une ligne");
      return lu.ok ? lu.valeur : lu.raison;
    };
    assert.deepEqual(
      [raison("-50", "un prix"), raison("-2", "une quantité"), raison("douze", "un prix"), raison("100000000", "un montant"), raison("1 250", "un prix")],
      [
        "Un prix ne se tape pas en négatif : retirez plutôt la ligne avec sa croix.",
        "Une quantité ne se tape pas en négatif : retirez plutôt la ligne avec sa croix.",
        "« douze » n'est pas un prix.",
        "« 100000000 » dépasse ce qu'une ligne peut porter.",
        nombreDeLigneLu("1 250"),
      ]
    );
  });

  const marque = Date.now();
  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise(
    { nom: `Nombres ${marque}` },
    { email: `nombres-${marque}@test.local`, nom: "Patron" }
  );
  const ctx = { utilisateurId, entrepriseId: entreprise.id };
  const chantier = await chantiersRepo.creerChantier(ctx, { nom: "Haie" });
  const ligne = await ajouterLignePrix(ctx, chantier.id, "Taille de haie", "300.00", { quantite: "20", prixUnitaire: "15.00" });

  await essai("un prix unitaire NÉGATIF est refusé, et la ligne ne bouge pas", async () => {
    await assert.rejects(modifierLignePrix(ctx, ligne.id, { prixUnitaire: "-500" }), (e: unknown) => {
      assert.ok(e instanceof NombreDeLigneRefuseError, `refusé autrement : ${String(e)}`);
      assert.equal(e.raison, "Un prix ne se tape pas en négatif : retirez plutôt la ligne avec sa croix.");
      // Ce que la ligne garde, pour que l'écran s'y remette.
      assert.deepEqual(e.enBase, { quantite: "20.00", prixUnitaire: "15.00", prixAncien: null, prixGrille: null, achatRetenu: null });
      return true;
    });
    const relue = (await listerLignesPrix(ctx, chantier.id)).find((l) => l.id === ligne.id);
    assert.equal(relue?.prixUnitaire, "15.00", "LE PRIX NÉGATIF S'EST ÉCRIT");
  });

  await essai("une quantité démesurée ou illisible est refusée avant la base (pas une erreur 500)", async () => {
    await assert.rejects(modifierLignePrix(ctx, ligne.id, { quantite: "100000000" }), /« 100000000 » dépasse ce qu'une ligne peut porter\./);
    await assert.rejects(modifierLignePrix(ctx, ligne.id, { quantite: "1e12" }), /« 1e12 » n'est pas une quantité\./);
  });

  await essai("une ligne AJOUTÉE avec un montant négatif est refusée", async () => {
    await assert.rejects(ajouterLignePrix(ctx, chantier.id, "Remise cachée", "-100.00"), /Un montant ne se tape pas en négatif/);
  });

  // **Par où l'écran du devis arrive** (`CLAUDE.md` §5 quater) : l'action.
  // Un refus levé n'arrivait jamais à l'écran (Next remplace son message par
  // un identifiant) ; rendu en valeur, il porte sa phrase et ce que la ligne
  // garde.
  await essai("l'action du devis rend le refus en valeur, avec ce que la ligne garde", async () => {
    process.env.AUTH_TEST_UTILISATEUR_ID = utilisateurId;
    try {
      const r = await majLigneAction(ligne.id, { quantite: "20", prixUnitaire: "-50" });
      assert.deepEqual(r, {
        ok: false,
        raison: "Un prix ne se tape pas en négatif : retirez plutôt la ligne avec sa croix.",
        enBase: { quantite: "20.00", prixUnitaire: "15.00", prixAncien: null, prixGrille: null, achatRetenu: null },
      });
    } finally {
      delete process.env.AUTH_TEST_UTILISATEUR_ID;
    }
    const relue = (await listerLignesPrix(ctx, chantier.id)).find((l) => l.id === ligne.id);
    assert.equal(relue?.prixUnitaire, "15.00", "LE PRIX NÉGATIF S'EST ÉCRIT");
  });

  // **Les retouches dictées passent par la même action** (revue des oublis
  // du 17 décembre 2026). La dictée ne rend jamais un prix négatif
  // (`montantDicte`) : un refus ici vient d'un appel fabriqué. Il arrête tout,
  // comme l'ajout, au lieu de passer en silence à la retouche suivante.
  await essai("une retouche fabriquée à prix négatif arrête les retouches, et rien ne s'écrit", async () => {
    process.env.AUTH_TEST_UTILISATEUR_ID = utilisateurId;
    try {
      await assert.rejects(
        appliquerRetouchesAction(chantier.id, [
          { type: "prix", ligneId: ligne.id, prixUnitaire: "-50" },
          { type: "libelle", ligneId: ligne.id, libelle: "Écrite après le refus" },
        ]),
        (e: unknown) => {
          assert.ok(e instanceof NombreDeLigneRefuseError, `refusé autrement : ${String(e)}`);
          assert.equal(e.raison, "Un prix ne se tape pas en négatif : retirez plutôt la ligne avec sa croix.");
          return true;
        }
      );
    } finally {
      delete process.env.AUTH_TEST_UTILISATEUR_ID;
    }
    const relue = (await listerLignesPrix(ctx, chantier.id)).find((l) => l.id === ligne.id);
    assert.equal(relue?.prixUnitaire, "15.00", "LE PRIX NÉGATIF S'EST ÉCRIT");
    assert.equal(relue?.libelle, "Taille de haie", "LA RETOUCHE SUIVANTE S'EST APPLIQUÉE APRÈS LE REFUS");
  });

  // **Ce qui s'écrit est ce qui a été lu** (relecture de la vague 2 des
  // doublons, 17 décembre 2026). Le contrôle lit « 1 234,56 » ou « HT 400 »
  // comme le calcul du montant ; le dépôt écrivait pourtant le texte reçu, et
  // PostgreSQL le refusait : une erreur 500 à la place d'une ligne juste.
  await essai("un prix écrit avec ses milliers s'écrit tel qu'il a été lu", async () => {
    const r = await modifierLignePrix(ctx, ligne.id, { prixUnitaire: "1 234,56" });
    assert.deepEqual([r?.prixUnitaire, r?.montant], ["1234.56", "24691.20"]);
  });

  await essai("une ligne ajoutée « HT 600 », 1,5 fois « 400 € », s'écrit telle qu'elle a été lue", async () => {
    const l = await ajouterLignePrix(ctx, chantier.id, "Bordure", "HT 600", { quantite: "1,5", prixUnitaire: "400 €" });
    assert.deepEqual([l.montant, l.quantite, l.prixUnitaire], ["600.00", "1.50", "400.00"]);
  });

  await essai("un prix ordinaire passe, et le montant suit la quantité", async () => {
    const r = await modifierLignePrix(ctx, ligne.id, { prixUnitaire: "16.00" });
    assert.equal(r?.montant, "320.00");
  });

  await pool.end();
  console.log(`\nNombres de ligne — ${echecs} échec(s).`);
  process.exit(echecs > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
