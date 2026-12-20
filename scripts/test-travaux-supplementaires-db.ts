import assert from "node:assert/strict";
import { pool } from "../src/server/db/client";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as clientsRepo from "../src/server/repositories/clients";
import * as devisRepo from "../src/server/repositories/devis";
import * as prixRepo from "../src/server/repositories/lignes-prix";
import {
  ajouterLigneDeFacture,
  emettreFacture,
  genererPdfFacturePourApercu,
  majLigneDeFacture,
  majMainDoeuvreDeFacture,
  reprendreLeDevisSurLaFacture,
  retirerLignesDeFacture,
  terminerChantier,
} from "../src/server/repositories/factures";
import { poserReglementRecu } from "../src/server/repositories/paiements-facture";
import { withEntreprise } from "../src/server/db/with-entreprise";
import { factures, lignesFacture } from "../src/server/db/schema";
import { asc, eq } from "drizzle-orm";
import { nettoyerBase } from "./_test-db";
import { texteDuPdf } from "./_lecteur-pdf-protege";
import { TITRE_TRAVAUX_SUPPLEMENTAIRES } from "../src/lib/reduction-devis";

// ═══════════════════════════════════════════════════════════════════════════
// LES TRAVAUX SUPPLÉMENTAIRES — sa demande du 31 août 2026, codée le 9
// ═══════════════════════════════════════════════════════════════════════════
//
// *« Si on effectue des travaux en plus chez un client, on n'a aucun moyen de
// rajouter les TS sur la facture. »* Puis, le 9 septembre : le bouton, la
// feuille, et **une seule facture** qui additionne les deux blocs.
//
// **POURQUOI UNE SUITE BASE, ET NON UNE SUITE NAVIGATEUR.** Ce qui se joue ici
// est un INVARIANT d'écriture, pas un écran : le devis accepté ne doit jamais
// se réécrire, et une facture arrêtée non plus. Les suites navigateur démarrent
// leur serveur sous un rôle qui traverse la RLS ; elles ne peuvent pas, par
// construction, éprouver ce qu'une écriture a le droit de toucher
// (`CLAUDE.md` §5). Tout ce qui suit tourne sous `atlas_app`, comme en
// production.
//
// **LE CONTRÔLE QUI COMPTE LE PLUS EST LE TROISIÈME** : reprendre le devis
// efface les lignes pour recopier la dernière version envoyée. Sans la colonne
// `supplement`, il emportait en silence le travail ajouté — au moment même où
// le patron croit ne remettre à jour que ses prix.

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

async function contexte(suffixe: string): Promise<Ctx> {
  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise(
    { nom: "Atelier des suppléments" },
    { email: `ts-${suffixe}-${Date.now()}@t.test` }
  );
  return { utilisateurId, entrepriseId: entreprise.id };
}

/**
 * Un chantier dont le devis est PARTI, et sa facture en brouillon. Les prix
 * d'après le premier posent d'autres lignes au devis, une par prix.
 */
async function factureEnBrouillon(ctx: Ctx, prix = "1000.00", ...autres: string[]) {
  const client = await clientsRepo.creerClient(ctx, { nom: "Mme Larousse", telephone: "0612345678" });
  const chantier = await chantiersRepo.creerChantier(ctx, {
    nom: "Chez Mme Larousse",
    adresseChantier: "14 chemin des Vignes",
    clientId: client.id,
  });
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Élagage de deux tilleuls", prix);
  for (const [rang, autre] of autres.entries()) {
    await prixRepo.ajouterLignePrix(ctx, chantier.id, `Taille de la haie ${rang + 1}`, autre);
  }
  const brouillon = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
  await devisRepo.envoyerDevis(ctx, brouillon.id);
  const facture = await terminerChantier(ctx, chantier.id);
  return { chantier, facture };
}

/**
 * Les lignes d'une facture, LUES DANS LE CONTEXTE DE SON ENTREPRISE.
 *
 * **Une requête hors `withEntreprise` ne rend rien, silencieusement**
 * (`CLAUDE.md` §3) — et c'est exactement ce qui est arrivé en écrivant cette
 * suite : elle annonçait « la facture ne recopie pas la ligne du devis » sur un
 * code juste, parce qu'elle interrogeait la base sans poser l'entreprise.
 */
async function lignesDe(ctx: Ctx, factureId: string) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const rows = await tx
      .select({
        id: lignesFacture.id,
        libelle: lignesFacture.libelle,
        montant: lignesFacture.montant,
        taux: lignesFacture.tauxTva,
        supplement: lignesFacture.supplement,
        ordre: lignesFacture.ordre,
        quantite: lignesFacture.quantite,
        prixUnitaire: lignesFacture.prixUnitaire,
        unite: lignesFacture.unite,
        miseEnForme: lignesFacture.miseEnForme,
      })
      .from(lignesFacture)
      .where(eq(lignesFacture.factureId, factureId))
      .orderBy(asc(lignesFacture.ordre));
    return rows;
  });
}

/** La ligne née du devis. */
/** « dont main d'œuvre HT », tel que la base le garde. */
async function mainDoeuvreEnBase(ctx: Ctx, factureId: string) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [f] = await tx
      .select({ mainDoeuvreHt: factures.mainDoeuvreHt })
      .from(factures)
      .where(eq(factures.id, factureId))
      .limit(1);
    return f?.mainDoeuvreHt ?? null;
  });
}

async function ligneDuDevis(ctx: Ctx, factureId: string) {
  const l = (await lignesDe(ctx, factureId)).find((x) => !x.supplement);
  assert.ok(l, "la facture ne porte aucune ligne venue du devis : il n'y a rien à éprouver");
  return l;
}

async function main() {
  await nettoyerBase();
  const ctx = await contexte("principal");

  await test("une facture neuve n'a AUCUN supplément — et ça se vérifie", async () => {
    // **Un contrôle qui mesure zéro ne mesure rien** (`CLAUDE.md` §5) : si
    // l'état de départ en portait déjà, tous les suivants seraient verts sans
    // rien prouver.
    const { facture } = await factureEnBrouillon(ctx);
    const lignes = await lignesDe(ctx, facture.id);
    assert.equal(lignes.length, 1, "la facture ne recopie pas la ligne du devis");
    assert.equal(lignes[0].supplement, false, "une ligne née du devis se déclare supplément");
  });

  await test("on ajoute un travail en plus, et il porte son propre taux", async () => {
    const { facture } = await factureEnBrouillon(ctx);
    const r = await ajouterLigneDeFacture(ctx, facture.id, "10.00");
    assert.ok(r.ok, `l'ajout est refusé : ${r.ok ? "" : r.raison}`);

    const maj = await majLigneDeFacture(ctx, facture.id, r.ligne.id, {
      libelle: "Dessouchage de la haie",
      quantite: "1",
      prixUnitaire: "300.00",
    });
    assert.ok(maj.ok, `la correction est refusée : ${maj.ok ? "" : maj.raison}`);
    assert.equal(maj.montant, "300.00", "le montant ne suit pas la saisie");

    const lignes = await lignesDe(ctx, facture.id);
    assert.equal(lignes.length, 2, "le supplément ne s'ajoute pas à la facture");
    const sup = lignes.find((l) => l.supplement);
    assert.ok(sup, "la ligne ajoutée ne se déclare pas supplément");
    assert.equal(sup.libelle, "Dessouchage de la haie");
    assert.equal(sup.taux, "10.00", "le taux propre au supplément n'est pas gardé");
    // Le rang vient APRÈS celui du devis : les deux blocs se lisent dans l'ordre.
    assert.ok(
      sup.ordre > lignes.find((l) => !l.supplement)!.ordre,
      "le supplément se range avant le devis"
    );
  });

  await test("« 2,50 » tapé au clavier français s'enregistre — et l'unité avec", async () => {
    // **Sa capture du 15 septembre 2026 :** une ligne « Érigerons », 12 × 2,50,
    // « Montant HT 0,00 € » et *« La correction n'a pas pu être enregistrée.
    // Réessayez. »* — *« une ligne érigeron est bloquée, je peux pas écrire »*.
    // Le champ est en `inputMode="decimal"` : sur un clavier français, le
    // doigt tombe sur la virgule, et PostgreSQL refuse « 2,50 » dans une colonne
    // numérique. L'écran du devis normalisait avant d'envoyer ; celui de la
    // facture envoyait ce que le champ portait, et l'exception devenait cette
    // phrase. La lecture d'un chiffre saisi vit désormais dans UNE règle,
    // côté dépôt : aucun écran n'a plus à y penser.
    const { facture } = await factureEnBrouillon(ctx);
    const r = await ajouterLigneDeFacture(ctx, facture.id);
    assert.ok(r.ok, `l'ajout est refusé : ${r.ok ? "" : r.raison}`);
    const maj = await majLigneDeFacture(ctx, facture.id, r.ligne.id, {
      libelle: "Érigerons",
      quantite: "12",
      prixUnitaire: "2,50",
      unite: "u",
    });
    assert.ok(maj.ok, `la correction est refusée : ${maj.ok ? "" : maj.raison}`);
    assert.equal(maj.montant, "30.00", "12 × 2,50 ne font pas 30,00");
    const sup = (await lignesDe(ctx, facture.id)).find((l) => l.supplement);
    assert.ok(sup, "la ligne ajoutée a disparu");
    assert.equal(Number(sup.prixUnitaire), 2.5, `le prix en base vaut « ${sup.prixUnitaire} »`);
    assert.equal(sup.unite, "u", "l'unité ne s'enregistre pas sur une ligne de facture");

    // Une unité effacée se retire ; une case vide vaut « 1 » pour la quantité
    // et « 0 » pour le prix, comme sur le devis — jamais une exception.
    const vide = await majLigneDeFacture(ctx, facture.id, r.ligne.id, { unite: "  ", quantite: "", prixUnitaire: " " });
    assert.ok(vide.ok, `la case vidée est refusée : ${vide.ok ? "" : vide.raison}`);
    assert.equal(vide.montant, "0.00");
    const apres = (await lignesDe(ctx, facture.id)).find((l) => l.supplement)!;
    assert.equal(apres.unite, null, "une unité effacée reste en base");
    assert.equal(Number(apres.quantite), 1);

    // Et ce qui n'est pas un nombre se refuse AVEC SES MOTS — pas « Réessayez ».
    const illisible = await majLigneDeFacture(ctx, facture.id, r.ligne.id, { prixUnitaire: "douze" });
    assert.ok(!illisible.ok, "« douze » est passé pour un prix");
    assert.match(illisible.ok ? "" : illisible.raison, /douze/, "le refus ne cite pas ce qui a été tapé");
  });

  await test("REPRENDRE LE DEVIS N'EMPORTE PAS LE SUPPLÉMENT — le défaut de la 0082", async () => {
    // C'est LE contrôle de ce lot. `reprendreLeDevisSurLaFacture` efface les
    // lignes pour recopier la dernière version envoyée ; sans la colonne
    // `supplement`, il emportait le travail ajouté sans un mot.
    const { chantier, facture } = await factureEnBrouillon(ctx, "1000.00");
    const ajout = await ajouterLigneDeFacture(ctx, facture.id);
    assert.ok(ajout.ok);
    await majLigneDeFacture(ctx, facture.id, ajout.ligne.id, {
      libelle: "Broyage sur place",
      prixUnitaire: "150.00",
    });

    // Un devis v2 part : le patron a corrigé son prix après coup.
    await prixRepo.ajouterLignePrix(ctx, chantier.id, "Évacuation", "200.00");
    const v2 = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
    await devisRepo.envoyerDevis(ctx, v2.id);

    const r = await reprendreLeDevisSurLaFacture(ctx, facture.id);
    assert.ok(r.ok, `la reprise est refusée : ${r.ok ? "" : r.raison}`);

    const lignes = await lignesDe(ctx, facture.id);
    const sup = lignes.filter((l) => l.supplement);
    assert.equal(sup.length, 1, "la reprise du devis a emporté les travaux supplémentaires");
    assert.equal(sup[0].libelle, "Broyage sur place", "le supplément a été réécrit par la reprise");
    assert.ok(
      lignes.some((l) => !l.supplement && l.libelle.includes("Évacuation")),
      "la reprise n'a pas apporté la nouvelle ligne du devis"
    );
  });

  // Sa demande du 9 décembre 2026 : *« quand j'ajoute des travaux en plus
  // sur la facture, il faut que j'aie la même possibilité »* que le bandeau du
  // devis. La forme se relit ici, contre la liste fermée, et ne s'enregistre
  // que si son texte redonne le libellé, comme sur le devis.
  await test("un travail en plus garde sa mise en forme, relue ; une forme qui ment ne passe pas", async () => {
    const { facture } = await factureEnBrouillon(ctx);
    const a = await ajouterLigneDeFacture(ctx, facture.id);
    assert.ok(a.ok);
    const forme = { blocs: [{ bouts: [{ texte: "Dessouchage", gras: true }] }, { bouts: [{ texte: "de la haie" }] }] };
    const maj = await majLigneDeFacture(ctx, facture.id, a.ligne.id, { libelle: "Dessouchage\nde la haie", miseEnForme: forme });
    assert.ok(maj.ok);
    const [ecrite] = (await lignesDe(ctx, facture.id)).filter((l) => l.supplement);
    assert.deepEqual(ecrite.miseEnForme, forme, "la forme n'est pas arrivée en base");

    const ment = await majLigneDeFacture(ctx, facture.id, a.ligne.id, {
      libelle: "Autre chose",
      miseEnForme: { blocs: [{ bouts: [{ texte: "<script>", gras: true }] }] },
    });
    assert.ok(ment.ok);
    const [relue] = (await lignesDe(ctx, facture.id)).filter((l) => l.supplement);
    assert.equal(relue.miseEnForme, null, "une forme dont le texte n'est pas le libellé s'est enregistrée");
  });

  // ═══════════════════════════════════════════════════════════════════════
  // AVANT L'ENVOI, TOUTE LIGNE SE CORRIGE — sa demande du 17 décembre 2026
  //
  // *« Ce que je veux, c'est que avant d'envoyer la facture, je puisse
  // supprimer des lignes si je le souhaite et je puisse modifier le prix des
  // lignes si je le souhaite. Et qu'en fonction de si je supprime une ligne ou
  // si je modifie le prix, que le total bouge en conséquence. »* Elle remplace
  // sa règle du 9 septembre (« le reste, impossible de les modifier ») pour la
  // facture en BROUILLON : une ligne du devis qui n'a pas été faite se retire,
  // un prix qui a changé se corrige. Une facture partie, elle, ne bouge plus.
  // ═══════════════════════════════════════════════════════════════════════

  await test("AVANT L'ENVOI, LE PRIX D'UNE LIGNE DU DEVIS SE CHANGE, et le total suit", async () => {
    const { facture } = await factureEnBrouillon(ctx, "1000.00");
    const duDevis = await ligneDuDevis(ctx, facture.id);
    const r = await majLigneDeFacture(ctx, facture.id, duDevis.id, { prixUnitaire: "800,50" });
    assert.ok(r.ok, r.ok ? "" : r.raison);
    assert.equal(r.montant, "800.50", "le montant de la ligne ne suit pas son prix");

    const [relue] = await lignesDe(ctx, facture.id);
    assert.equal(relue.prixUnitaire, "800.50", "le prix tapé n'est pas arrivé en base");
    assert.equal(relue.supplement, false, "la ligne a changé de bloc en changeant de prix");

    // Le papier du brouillon, celui qu'il relit avant d'envoyer, compte le
    // prix neuf : 800,50 HT, 960,60 TTC.
    const pdf = texteDuPdf(await genererPdfFacturePourApercu(ctx, facture.id)).replace(/[\s\u00a0\u202f]/g, "");
    assert.ok(pdf.includes("960,60"), "le PDF du brouillon ne compte pas le prix corrigé");

    const emise = await emettreFacture(ctx, facture.id);
    assert.equal(emise.totalHt, "800.50", `HT : ${emise.totalHt}`);
    assert.equal(emise.totalTtc, "960.60", `TTC : ${emise.totalTtc}`);
  });

  // **Sa réponse du 17 décembre 2026 : refuser le prix négatif.** Le retrait
  // enlève ce qui n'a pas été fait ; une ligne négative retirait de l'argent
  // sans le dire. Le devis la refusait déjà (`nombreDeLigneLu`) : la facture
  // lit le même nombre, par la même règle.
  await test("UN PRIX OU UNE QUANTITÉ NÉGATIFS SE REFUSENT, et la ligne ne bouge pas", async () => {
    const { facture } = await factureEnBrouillon(ctx, "1000.00");
    const duDevis = await ligneDuDevis(ctx, facture.id);
    const prix = await majLigneDeFacture(ctx, facture.id, duDevis.id, { prixUnitaire: "-50" });
    assert.equal(prix.ok, false, "un prix négatif s'est écrit sur la facture");
    assert.match(prix.ok ? "" : prix.raison, /Un prix ne se tape pas en négatif : retirez plutôt la ligne avec sa croix\./);
    const quantite = await majLigneDeFacture(ctx, facture.id, duDevis.id, { quantite: "-2" });
    assert.equal(quantite.ok, false, "une quantité négative s'est écrite sur la facture");
    assert.match(quantite.ok ? "" : quantite.raison, /Une quantité ne se tape pas en négatif/);
    const demesure = await majLigneDeFacture(ctx, facture.id, duDevis.id, { prixUnitaire: "100000000" });
    assert.equal(demesure.ok, false, "un prix plus grand que la colonne est passé");
    assert.match(demesure.ok ? "" : demesure.raison, /100000000/);
    // Chaque refus rend ce que la ligne garde : l'écran s'y remet, et son
    // total redit celui de la base (`persisterLigne`).
    for (const refus of [prix, quantite, demesure]) {
      assert.deepEqual(refus.ok ? null : refus.enBase, { quantite: "1.00", prixUnitaire: "1000.00" }, "le refus ne dit pas ce que la base garde");
    }

    const [relue] = await lignesDe(ctx, facture.id);
    assert.deepEqual([relue.prixUnitaire, relue.quantite, relue.montant], ["1000.00", "1.00", "1000.00"], "la ligne a bougé");
    const emise = await emettreFacture(ctx, facture.id);
    assert.equal(emise.totalHt, "1000.00", `HT : ${emise.totalHt}`);
  });

  await test("…et une ligne du devis qui n'a pas été faite se retire : le total perd son montant", async () => {
    const { facture } = await factureEnBrouillon(ctx, "1000.00", "300.00");
    const avant = await lignesDe(ctx, facture.id);
    assert.equal(avant.length, 2, "le devis ne porte pas ses deux lignes : il n'y a rien à éprouver");
    const nonFaite = avant.find((l) => l.montant === "300.00");
    assert.ok(nonFaite);

    const r = await retirerLignesDeFacture(ctx, facture.id, nonFaite.id);
    assert.ok(r.ok, r.ok ? "" : r.raison);
    assert.equal(r.retirees, 1, "la ligne du devis n'a pas été retirée");
    assert.deepEqual((await lignesDe(ctx, facture.id)).map((l) => l.montant), ["1000.00"]);

    const emise = await emettreFacture(ctx, facture.id);
    assert.equal(emise.totalHt, "1000.00", `HT : ${emise.totalHt}`);
    assert.equal(emise.totalTtc, "1200.00", `TTC : ${emise.totalTtc}`);
  });

  await test("« DONT MAIN D'ŒUVRE » RESTE UNE PART DU TOTAL quand une ligne part ou baisse", async () => {
    // Une part ne dépasse pas le tout (`montantMainDoeuvreValide`) : c'était
    // tenu à la saisie de la main d'œuvre, et les lignes du devis ne
    // bougeaient pas. Elles bougent : la borne doit suivre ce qu'elles valent.
    const { facture } = await factureEnBrouillon(ctx, "1000.00", "300.00");
    const mo = await majMainDoeuvreDeFacture(ctx, facture.id, "900");
    assert.ok(mo.ok);
    assert.equal(mo.mainDoeuvreHt, "900.00");

    const grande = (await lignesDe(ctx, facture.id)).find((l) => l.montant === "1000.00");
    assert.ok(grande);
    const r = await retirerLignesDeFacture(ctx, facture.id, grande.id);
    assert.ok(r.ok, r.ok ? "" : r.raison);
    assert.equal(r.ok && r.mainDoeuvreHt, "300.00", "le retrait ne rend pas « dont main d'œuvre » borné");
    assert.equal(await mainDoeuvreEnBase(ctx, facture.id), "300.00", "« dont main d'œuvre » dépasse le total HT");

    const [restante] = await lignesDe(ctx, facture.id);
    const m = await majLigneDeFacture(ctx, facture.id, restante.id, { prixUnitaire: "200" });
    assert.ok(m.ok, m.ok ? "" : m.raison);
    assert.equal(m.ok && m.mainDoeuvreHt, "200.00", "la correction ne rend pas « dont main d'œuvre » borné");
    assert.equal(await mainDoeuvreEnBase(ctx, facture.id), "200.00", "« dont main d'œuvre » dépasse le total HT");

    // Un prix qui MONTE ne gonfle pas « dont » : c'est un montant qu'il a
    // dit, la borne ne fait que le tenir sous le total.
    const h = await majLigneDeFacture(ctx, facture.id, restante.id, { prixUnitaire: "5000" });
    assert.ok(h.ok);
    assert.equal(await mainDoeuvreEnBase(ctx, facture.id), "200.00", "« dont main d'œuvre » a grossi tout seul");
  });

  await test("UN RÈGLEMENT REÇU QUI PASSE LE TOTAL ARRÊTE L'ENVOI, et la facture reste à corriger", async () => {
    // L'acompte n'est comparé au total qu'au moment où on le note
    // (`refusDuReglementRecu`). Une ligne retirée ensuite fait passer le total
    // sous ce qui est déjà reçu : la pièce partait avec « Net à payer 0,00 € »
    // sous un acompte plus grand que la facture.
    const { facture } = await factureEnBrouillon(ctx, "1000.00", "300.00");
    const recu = await poserReglementRecu(ctx, facture.id, {
      date: "2026-12-01",
      montant: "1560.00",
      moyen: "virement",
      numero: null,
    });
    assert.ok(recu.ok, recu.ok ? "" : recu.raison);

    const grande = (await lignesDe(ctx, facture.id)).find((l) => l.montant === "1000.00");
    assert.ok(grande);
    const r = await retirerLignesDeFacture(ctx, facture.id, grande.id);
    assert.ok(r.ok, r.ok ? "" : r.raison);

    await assert.rejects(
      emettreFacture(ctx, facture.id),
      /Les règlements reçus \(1\s560,00\s€\) dépassent le total de la facture \(360,00\s€\)/,
      "la facture est partie avec un règlement plus grand qu'elle"
    );
    const statut = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
      const [f] = await tx.select({ statut: factures.statut }).from(factures).where(eq(factures.id, facture.id));
      return f?.statut;
    });
    assert.equal(statut, "brouillon", "la facture refusée n'est plus un brouillon");
  });

  await test("une ligne d'une AUTRE facture ne se touche pas depuis celle-ci", async () => {
    // Sans la protection du devis, c'est la facture dans le WHERE qui tient :
    // un identifiant de ligne venu d'une autre facture ne vise rien.
    const a = await factureEnBrouillon(ctx, "1000.00");
    const b = await factureEnBrouillon(ctx, "500.00");
    const deB = await ligneDuDevis(ctx, b.facture.id);
    const maj = await majLigneDeFacture(ctx, a.facture.id, deB.id, { prixUnitaire: "1" });
    assert.equal(maj.ok, false, "une ligne d'une autre facture a été corrigée");
    const ret = await retirerLignesDeFacture(ctx, a.facture.id, deB.id);
    assert.equal(ret.ok && ret.retirees, 0, "une ligne d'une autre facture a été retirée");
    assert.deepEqual((await lignesDe(ctx, b.facture.id)).map((l) => l.montant), ["500.00"]);
  });

  await test("UNE FACTURE PARTIE NE SE RETOUCHE PLUS : ni son prix, ni ses lignes", async () => {
    const { facture } = await factureEnBrouillon(ctx);
    const duDevis = await ligneDuDevis(ctx, facture.id);
    await emettreFacture(ctx, facture.id);
    const maj = await majLigneDeFacture(ctx, facture.id, duDevis.id, { prixUnitaire: "1.00" });
    assert.equal(maj.ok, false, "le prix d'une facture partie a été réécrit");
    assert.match(maj.ok ? "" : maj.raison, /arrêtée/);
    const ret = await retirerLignesDeFacture(ctx, facture.id, duDevis.id);
    assert.equal(ret.ok, false, "une ligne d'une facture partie a été retirée");
    assert.deepEqual((await lignesDe(ctx, facture.id)).map((l) => l.montant), [duDevis.montant]);
  });

  await test("le « − » referme la catégorie : tous les suppléments partent, le devis reste", async () => {
    const { facture } = await factureEnBrouillon(ctx);
    const poses: string[] = [];
    for (const prix of ["100.00", "200.00"]) {
      const a = await ajouterLigneDeFacture(ctx, facture.id);
      assert.ok(a.ok);
      poses.push(a.ligne.id);
      await majLigneDeFacture(ctx, facture.id, a.ligne.id, { libelle: "Extra", prixUnitaire: prix });
    }
    assert.equal((await lignesDe(ctx, facture.id)).filter((l) => l.supplement).length, 2);

    // L'écran retire la catégorie ligne à ligne (`retirerLaCategorie`).
    for (const id of poses) {
      const r = await retirerLignesDeFacture(ctx, facture.id, id);
      assert.ok(r.ok);
      assert.equal(r.retirees, 1, "le retrait n'a pas emporté sa ligne");
    }
    const lignes = await lignesDe(ctx, facture.id);
    assert.equal(lignes.length, 1, "le devis n'a pas survécu au retrait des suppléments");
    assert.equal(lignes[0].supplement, false);
  });

  await test("LES TOTAUX ET LA TVA SUIVENT — deux taux sur une seule facture", async () => {
    // Rien n'a été écrit pour cela : `emettreFacture` recalcule depuis les
    // lignes par `totauxAvecReduction`, qui sait déjà grouper par taux. Ce
    // contrôle existe pour que ça reste vrai.
    const { facture } = await factureEnBrouillon(ctx, "1000.00");
    const a = await ajouterLigneDeFacture(ctx, facture.id, "10.00");
    assert.ok(a.ok);
    await majLigneDeFacture(ctx, facture.id, a.ligne.id, {
      libelle: "Dessouchage",
      prixUnitaire: "300.00",
    });

    const emise = await emettreFacture(ctx, facture.id);
    // 1 000 à 20 % = 200 ; 300 à 10 % = 30 ; HT 1 300, TVA 230, TTC 1 530.
    assert.equal(emise.totalHt, "1300.00", `HT : ${emise.totalHt}`);
    assert.equal(emise.totalTva, "230.00", `TVA : ${emise.totalTva} — les deux taux ne sont pas séparés`);
    assert.equal(emise.totalTtc, "1530.00", `TTC : ${emise.totalTtc}`);
  });

  // ═══════════════════════════════════════════════════════════════════════
  // LE PDF DU BROUILLON — la porte par laquelle le patron est passé.
  //
  // **Les deux cas ci-dessous manquaient, et il l'a payé le 10 septembre 2026.**
  // Le contrôle des totaux juste au-dessus éprouve `emettreFacture`, qui
  // recalculait déjà : il ne pouvait donc RIEN dire du PDF qu'on relit avant
  // d'émettre. Or c'est celui-là que le patron a ouvert, et il portait
  // « Total HT 1 750 € » sous des lignes qui font 4 450 €.
  //
  // C'est la faute que `CLAUDE.md` §5 quater nomme : un contrôle entré par la
  // porte de service ne dit rien de la porte d'entrée.
  // ═══════════════════════════════════════════════════════════════════════

  /**
   * Le titre du bloc est-il sur le papier ?
   *
   * **On efface les blancs avant de chercher, et ce n'est pas du confort.** Les
   * intertitres du document sont écrits en capitales ESPACÉES — `ecrireEspace`
   * pose les lettres une à une —, si bien que le texte extrait rend
   * « T R A V A U X … » avec des retours à la ligne au milieu. Un `includes`
   * naïf n'y trouve donc jamais rien : ce contrôle a d'abord rougi sur un PDF
   * qui portait parfaitement son titre, en accusant le produit
   * (`CLAUDE.md` §5 — un message qui désigne le mauvais coupable coûte plus
   * cher que pas de message).
   */
  const porteLeTitreDuSupplement = (pdf: Uint8Array) =>
    texteDuPdf(pdf).replace(/[\s\u00a0]/g, "").includes(
      TITRE_TRAVAUX_SUPPLEMENTAIRES.replace(/\s/g, "")
    );

  await test("LE PDF DU BROUILLON COMPTE LE SUPPLÉMENT — ses chiffres du 10 septembre", async () => {
    const { facture } = await factureEnBrouillon(ctx, "1750.00");
    const a = await ajouterLigneDeFacture(ctx, facture.id, null);
    assert.ok(a.ok);
    await majLigneDeFacture(ctx, facture.id, a.ligne.id, {
      libelle: "Pennisetum arracher",
      quantite: "6",
      prixUnitaire: "450.00",
    });

    const texte = texteDuPdf(await genererPdfFacturePourApercu(ctx, facture.id));
    const sansEspaces = texte.replace(/[\s\u00a0]/g, "");

    // 1 750 + 2 700 = 4 450 ; TVA 20 % = 890 ; TTC 5 340. Ce sont les chiffres
    // de SA facture, et le PDF en écrivait trois qui ne s'accordaient pas.
    assert.ok(
      sansEspaces.includes("4450,00"),
      `le Total HT du PDF ignore le supplément — il devrait valoir 4 450,00 €`
    );
    assert.ok(
      sansEspaces.includes("5340,00"),
      `le Total TTC du PDF ne suit pas ses propres lignes — il devrait valoir 5 340,00 €`
    );
    // **Et les trois doivent s'ACCORDER** : c'est ce qui manquait, pas un
    // chiffre isolé. Un PDF qui écrit 1 750 + 890 = 2 100 se contredit tout
    // seul, et c'est le client qui refait l'addition.
    assert.ok(sansEspaces.includes("890,00"), "la TVA a disparu du PDF");
  });

  await test("LE PDF DU BROUILLON SÉPARE LES DEUX BLOCS — sa demande, en toutes lettres", async () => {
    const { facture } = await factureEnBrouillon(ctx, "1750.00");

    // **Sans supplément, le titre ne doit PAS s'écrire** — un bloc « travaux
    // supplémentaires » au-dessus de rien ferait chercher au client ce qui
    // n'existe pas. On le vérifie AVANT, sinon le cas d'après ne prouverait
    // rien : le titre pourrait être écrit sur toutes les factures.
    assert.ok(
      !porteLeTitreDuSupplement(await genererPdfFacturePourApercu(ctx, facture.id)),
      "le titre s'écrit sur une facture qui n'a aucun supplément"
    );

    const a = await ajouterLigneDeFacture(ctx, facture.id, null);
    assert.ok(a.ok);
    await majLigneDeFacture(ctx, facture.id, a.ligne.id, {
      libelle: "Pennisetum arracher",
      prixUnitaire: "450.00",
    });

    assert.ok(
      porteLeTitreDuSupplement(await genererPdfFacturePourApercu(ctx, facture.id)),
      "le PDF ne sépare pas le supplément : le client croit lire une ligne du devis"
    );
  });

  await test("UNE FACTURE ARRÊTÉE NE REÇOIT PLUS RIEN — et le refus se dit", async () => {
    const { facture } = await factureEnBrouillon(ctx);
    await emettreFacture(ctx, facture.id);

    const a = await ajouterLigneDeFacture(ctx, facture.id);
    assert.equal(a.ok, false, "on a pu ajouter un travail à une facture partie");
    assert.match(
      a.ok ? "" : a.raison,
      /arrêtée/,
      "le refus n'explique pas pourquoi : le patron ne saurait pas quoi faire"
    );
    assert.equal((await lignesDe(ctx, facture.id)).filter((l) => l.supplement).length, 0);
  });

  await test("une facture d'une AUTRE entreprise n'existe pas pour celle-ci", async () => {
    // L'isolation ne se contourne pas par un identifiant deviné : ce n'est pas
    // « refusé », c'est introuvable (`withEntreprise`).
    const voisin = await contexte("voisin");
    const { facture } = await factureEnBrouillon(voisin);
    const r = await ajouterLigneDeFacture(ctx, facture.id);
    assert.equal(r.ok, false, "une facture d'à côté a accepté un supplément");
    assert.match(r.ok ? "" : r.raison, /introuvable/);
  });
}

main()
  .catch((e) => {
    console.error(e);
    failed++;
  })
  .finally(async () => {
    await pool.end();
    console.log(`\n${failed === 0 ? "✅" : "❌"} Travaux supplémentaires — ${passed} réussi(s), ${failed} échec(s).`);
    process.exit(failed === 0 ? 0 : 1);
  });
