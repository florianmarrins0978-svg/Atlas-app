// UN NOMBRE NÉGATIF NE S'ENREGISTRE NULLE PART, ET LE REFUS SE DIT.
//
// **Sa demande du 17 décembre 2026 :** *« Corrige ça : Huit autres écrans
// acceptent encore un prix négatif. Le pire : un achat de TVA s'enregistre à
// -50 €. »* Le devis et la facture refusaient déjà un prix négatif sur une
// ligne (`test-nombres-de-ligne-db.ts`). Ailleurs, « -50 » entrait au relevé
// de TVA, effaçait un prix de la grille ou la main d'œuvre de la facture sans
// un mot, ou tombait sur la contrainte de la base, sans phrase.
//
// Chaque cas entre par la porte du patron, l'action de l'écran (`CLAUDE.md`
// §5 quater), et vérifie en base que rien ne s'est écrit.

import assert from "node:assert/strict";
import { pool } from "../src/server/db/client";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as clientsRepo from "../src/server/repositories/clients";
import * as devisRepo from "../src/server/repositories/devis";
import * as prixRepo from "../src/server/repositories/lignes-prix";
import { emettreFacture, terminerChantier } from "../src/server/repositories/factures";
import { reglementsRecus } from "../src/server/repositories/paiements-facture";
import { avoirsDeLaFacture } from "../src/server/repositories/avoirs";
import { listerAchatsTva } from "../src/server/repositories/achats-tva";
import { poserPrixGrille, prixConnusDe } from "../src/server/repositories/grille-prix";
import { lireGrilles } from "../src/server/repositories/grilles-reglables";
import { celluleAbattage } from "../src/lib/grille-prix";
import { creerTarif, getTarif } from "../src/server/repositories/tarifs";
import { withEntreprise } from "../src/server/db/with-entreprise";
import { factures, paiementsFacture } from "../src/server/db/schema";
import { eq } from "drizzle-orm";
import { lireLeNombreTape } from "../src/lib/montant-ecrivable";
import { montantSaisi } from "../src/lib/achat-tva";
import { relireContrat } from "../src/lib/contrats-entretien";
import { ajouterAchatAction } from "../src/app/termines/tva/actions";
import {
  faireUnAvoirAction,
  majMainDoeuvreFactureAction,
  majReglementRecuAction,
  poserReglementRecuAction,
  recuLePaiementAction,
} from "../src/app/chantiers/[id]/facture/actions";
import { poserPrixGrilleAction } from "../src/app/reglages/prix/actions";
import { modifierTarifAction } from "../src/app/reglages/actions";
import { ajouterPrixAction } from "../src/app/reglages/fournisseurs/actions";
import { joindreFactureHorsAtlasAction } from "../src/app/termines/comptable/actions";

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

/** Le formulaire de la feuille d'achat, tel que l'écran l'envoie. */
function achat(champs: { totalTtc: string; tauxTva?: string; tvaTicket?: string }) {
  const fd = new FormData();
  fd.set("fournisseur", "Station du Val");
  fd.set("dateAchat", "2026-12-17");
  fd.set("totalTtc", champs.totalTtc);
  fd.set("tauxTva", champs.tauxTva ?? "");
  fd.set("tvaTicket", champs.tvaTicket ?? "");
  fd.set("nature", "autre");
  fd.set("saisie", "main");
  fd.set("moyen", "carte");
  return fd;
}

async function main() {
  console.log("=== Un nombre négatif ne s'enregistre nulle part ===\n");

  // ── La règle, sans base ────────────────────────────────────────────────
  await essai("la phrase d'une case hors d'une ligne : elle nomme la case, sans parler de croix", () => {
    const raison = (brut: string, quoi: string) => {
      const lu = lireLeNombreTape(brut, quoi, "dans une case");
      return lu.ok ? lu.valeur : lu.raison;
    };
    assert.deepEqual(
      [raison("-50", "un total"), raison("douze", "un prix"), raison("100000000", "un montant"), raison("  ", "un prix"), raison("1 250,5", "un prix")],
      ["Un total ne se tape pas en négatif.", "« douze » n'est pas un prix.", "« 100000000 » est trop grand.", "Tapez un prix.", "1250.5"]
    );
  });

  await essai("la phrase d'une ligne garde sa croix", () => {
    const lu = lireLeNombreTape("-50", "un prix", "sur une ligne");
    assert.deepEqual(lu, { ok: false, raison: "Un prix ne se tape pas en négatif : retirez plutôt la ligne avec sa croix." });
  });

  await essai("un montant de ticket négatif ne se lit plus comme un montant", () => {
    assert.deepEqual([montantSaisi("-50"), montantSaisi("-0,01"), montantSaisi("20 %"), montantSaisi("12,345")], [null, null, 20, 12.35]);
  });

  await essai("le prix d'un passage négatif se refuse avec ses mots", () => {
    const r = relireContrat({
      prestations: [{ libelle: "Tonte", famille: null, mois: [4], foisParMois: 1, prixPassageHt: "-50" }],
      debut: "2027-01-01",
      dureeMois: 12,
      reconduit: true,
      facturation: "passage",
      avecCompteRendu: false,
    });
    assert.deepEqual(r, { ok: false, refus: "Le prix de « Tonte » ne se tape pas en négatif." });
  });

  // ── Par la porte du patron ─────────────────────────────────────────────
  const marque = Date.now();
  const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise(
    { nom: `Négatifs ${marque}` },
    { email: `negatifs-${marque}@test.local`, nom: "Patron" }
  );
  const ctx = { utilisateurId, entrepriseId: entreprise.id };
  process.env.AUTH_TEST_UTILISATEUR_ID = utilisateurId;

  try {
    await essai("LE PIRE : un achat à -50 € ne s'enregistre pas, et le refus le dit", async () => {
      const r = await ajouterAchatAction(achat({ totalTtc: "-50" }));
      assert.deepEqual(r, { ok: false, raison: "Un total ne se tape pas en négatif." });
      assert.equal((await listerAchatsTva(ctx, "2026-12-01", "2026-12-31")).length, 0, "L'ACHAT NÉGATIF EST ENTRÉ AU RELEVÉ DE TVA");
    });

    await essai("une TVA ou un taux négatifs se refusent avec leur nom", async () => {
      assert.deepEqual(await ajouterAchatAction(achat({ totalTtc: "120", tvaTicket: "-20" })), { ok: false, raison: "Une TVA ne se tape pas en négatif." });
      assert.deepEqual(await ajouterAchatAction(achat({ totalTtc: "120", tauxTva: "-20", tvaTicket: "20" })), { ok: false, raison: "Un taux ne se tape pas en négatif." });
      assert.equal((await listerAchatsTva(ctx, "2026-12-01", "2026-12-31")).length, 0);
    });

    await essai("un achat ordinaire passe toujours, son taux écrit « 20 % »", async () => {
      const r = await ajouterAchatAction(achat({ totalTtc: "120,00", tauxTva: "20 %", tvaTicket: "20,00" }));
      assert.equal(r.ok, true, JSON.stringify(r));
      assert.equal((await listerAchatsTva(ctx, "2026-12-01", "2026-12-31")).length, 1);
    });

    await essai("la main d'œuvre de la facture : « -50 » ne l'efface plus, le refus rend ce que la base garde", async () => {
      const client = await clientsRepo.creerClient(ctx, { nom: "M. Garnier", telephone: "0612345678" });
      const chantier = await chantiersRepo.creerChantier(ctx, { nom: "Chez M. Garnier", adresseChantier: "3 rue des Lilas", clientId: client.id });
      await prixRepo.ajouterLignePrix(ctx, chantier.id, "Taille de la haie", "1000.00");
      const devis = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
      await devisRepo.envoyerDevis(ctx, devis.id);
      const facture = await terminerChantier(ctx, chantier.id);
      const pose = await majMainDoeuvreFactureAction(facture.id, "400");
      assert.equal(pose.succes, true, JSON.stringify(pose));

      const r = await majMainDoeuvreFactureAction(facture.id, "-50");
      assert.deepEqual(r, { succes: false, erreur: "Un montant ne se tape pas en négatif.", mainDoeuvreHt: "400.00" });
      const [f] = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
        tx.select({ mainDoeuvreHt: factures.mainDoeuvreHt }).from(factures).where(eq(factures.id, facture.id))
      );
      assert.equal(f.mainDoeuvreHt, "400.00", "LE MONTANT NÉGATIF A EFFACÉ LA MAIN D'ŒUVRE");

      // Le geste qui retire, lui, retire toujours.
      assert.deepEqual(await majMainDoeuvreFactureAction(facture.id, null), { succes: true, mainDoeuvreHt: null });
    });

    const cellule = celluleAbattage("au_pied", 45, (await lireGrilles(ctx)).axes)!;
    await essai("la grille de prix : « -50 » et « gratuit » n'effacent plus le prix posé", async () => {
      await poserPrixGrille(ctx, "abattage", cellule.cle, "300");
      assert.deepEqual(await poserPrixGrilleAction("abattage", cellule.cle, "-50"), { ok: false, raison: "Un prix ne se tape pas en négatif.", prix: "300.00" });
      assert.deepEqual(await poserPrixGrilleAction("abattage", cellule.cle, "gratuit"), { ok: false, raison: "« gratuit » n'est pas un prix.", prix: "300.00" });
      assert.equal((await prixConnusDe(ctx, "abattage")).get(cellule.cle), "300.00", "LE PRIX NÉGATIF A EFFACÉ LA CASE");
    });

    await essai("la grille de prix : vider la case l'efface toujours", async () => {
      assert.deepEqual(await poserPrixGrilleAction("abattage", cellule.cle, ""), { ok: true });
      assert.equal((await prixConnusDe(ctx, "abattage")).get(cellule.cle), undefined);
    });

    await essai("Mes tarifs : « -50 » se refuse en valeur, avec le prix gardé", async () => {
      const tarif = await creerTarif(ctx, { intitule: "Tonte", prix: "40" });
      const r = await modifierTarifAction(tarif.id, { prix: "-50" });
      assert.deepEqual(r, { ok: false, raison: "Un prix ne se tape pas en négatif.", prix: "40.00" });
      assert.equal((await getTarif(ctx, tarif.id))?.prix, "40.00");
      const bon = await modifierTarifAction(tarif.id, { prix: "45,5" });
      assert.equal(bon.ok && bon.tarif.prix, "45.50");
    });

    await essai("le prix d'achat d'un fournisseur : le refus dit « négatif »", async () => {
      const r = await ajouterPrixAction("00000000-0000-4000-8000-000000000000", { nom: "Gazole", unite: "litre", prix: "-50" });
      assert.deepEqual(r, { ok: false, raison: "Un prix ne se tape pas en négatif." });
    });

    await essai("le total d'une facture faite hors de Cause : le refus dit « négatif »", async () => {
      const piece = { cle: `entreprises/${ctx.entrepriseId}/factures-hors-atlas/x.jpg`, nature: "photo" as const, total: "-50" };
      const r = await joindreFactureHorsAtlasAction("00000000-0000-4000-8000-000000000000", piece);
      assert.deepEqual(r, { ok: false, raison: "Un total ne se tape pas en négatif.", piece });
    });

    // ── Sa réponse du 18 décembre 2026 : « Oui un nombre négatif ne doit pas
    //    passer », pour le paiement de la facture et pour l'avoir ──────────
    const factureDe = async (nom: string) => {
      const client = await clientsRepo.creerClient(ctx, { nom, telephone: "0612345678" });
      const chantier = await chantiersRepo.creerChantier(ctx, { nom: `Chez ${nom}`, adresseChantier: "3 rue des Lilas", clientId: client.id });
      await prixRepo.ajouterLignePrix(ctx, chantier.id, "Taille de la haie", "600.00");
      const devis = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
      await devisRepo.envoyerDevis(ctx, devis.id);
      return terminerChantier(ctx, chantier.id);
    };
    const paiementsDe = (factureId: string) =>
      withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
        tx.select({ montant: paiementsFacture.montant }).from(paiementsFacture).where(eq(paiementsFacture.factureId, factureId))
      );

    await essai("le paiement de la facture : « -50 » se refuse en disant « négatif », rien n'est noté", async () => {
      const emise = await emettreFacture(ctx, (await factureDe("M. Roux")).id);
      const r = await recuLePaiementAction(emise.id, { date: emise.dateEmission!, montant: "-50", moyen: "virement", numero: null });
      assert.deepEqual(r, { succes: false, erreur: "Un montant ne se tape pas en négatif." });
      assert.equal((await paiementsDe(emise.id)).length, 0, "LE PAIEMENT NÉGATIF A ÉTÉ NOTÉ");
      // Le vide et le zéro gardent leur phrase, et un vrai paiement passe.
      for (const montant of ["", "0"]) {
        assert.deepEqual(await recuLePaiementAction(emise.id, { date: emise.dateEmission!, montant, moyen: "virement", numero: null }), {
          succes: false,
          erreur: "Le montant reçu doit être un nombre positif.",
        });
      }
      assert.deepEqual(await recuLePaiementAction(emise.id, { date: emise.dateEmission!, montant: "120,00", moyen: "virement", numero: null }), { succes: true });
      assert.deepEqual((await paiementsDe(emise.id)).map((p) => p.montant), ["120.00"]);
    });

    await essai("l'acompte d'une facture en brouillon : « -50 » se refuse en disant « négatif », posé comme corrigé", async () => {
      const brouillon = await factureDe("Mme Lenoir");
      const posee = { date: "2026-12-18", montant: "-50", moyen: "virement" as const, numero: null };
      assert.deepEqual(await poserReglementRecuAction(brouillon.id, posee), { succes: false, erreur: "Un montant ne se tape pas en négatif." });
      // Ni sans dire comment le client a payé, posé comme corrigé.
      const sansMoyen = { succes: false, erreur: "Choisissez comment le client a payé." };
      assert.deepEqual(await poserReglementRecuAction(brouillon.id, { ...posee, montant: "200", moyen: null }), sansMoyen);
      const bon = await poserReglementRecuAction(brouillon.id, { ...posee, montant: "200" });
      assert.equal(bon.succes, true, JSON.stringify(bon));
      const [acompte] = await reglementsRecus(ctx, brouillon.id);
      assert.deepEqual(await majReglementRecuAction(acompte.id, { montant: "-50" }), { succes: false, erreur: "Un montant ne se tape pas en négatif." });
      assert.deepEqual(await majReglementRecuAction(acompte.id, { moyen: null }), sansMoyen);
      assert.deepEqual((await paiementsDe(brouillon.id)).map((p) => p.montant), ["200.00"], "L'ACOMPTE A CHANGÉ");
      assert.equal((await reglementsRecus(ctx, brouillon.id))[0]!.moyen, "virement");
    });

    await essai("l'avoir : « -50 » se refuse en disant « négatif », aucun avoir n'est fait", async () => {
      const emise = await emettreFacture(ctx, (await factureDe("M. Perrin")).id);
      const r = await faireUnAvoirAction(emise.id, { portee: null, montantTtc: "-50", motif: "Geste commercial" });
      assert.deepEqual(r, { succes: false, erreur: "Un montant ne se tape pas en négatif." });
      assert.equal((await avoirsDeLaFacture(ctx, emise.id)).length, 0, "L'AVOIR NÉGATIF A ÉTÉ FAIT");
      assert.deepEqual(await faireUnAvoirAction(emise.id, { portee: null, montantTtc: "0", motif: "Geste commercial" }), {
        succes: false,
        erreur: "Un avoir de 0 € ne change rien.",
      });
    });
  } finally {
    delete process.env.AUTH_TEST_UTILISATEUR_ID;
  }

  await pool.end();
  console.log(`\nNombres négatifs — ${echecs} échec(s).`);
  process.exit(echecs > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
