import assert from "node:assert/strict";
import { eq, sql } from "drizzle-orm";
import { pool } from "../src/server/db/client";
import { alluresDocuments, entreprises, factures, lignesDevis, lignesFacture } from "../src/server/db/schema";
import { withEntreprise } from "../src/server/db/with-entreprise";
import { creerEntreprise } from "../src/server/repositories/entreprises";
import { creerChantier } from "../src/server/repositories/chantiers";
import { creerClient } from "../src/server/repositories/clients";
import { ajouterLignePrix, listerLignesPrix, modifierLignePrix, reprendreLesLignesPrix } from "../src/server/repositories/lignes-prix";
import { ajouterPrixAchat, creerSociete, prixAchatCandidats } from "../src/server/repositories/fournisseurs-partenaires";
import { envoyerDevis, getOuCreerDevisBrouillon } from "../src/server/repositories/devis";
import {
  delierLeForfaitDeLaFacture,
  emettreFacture,
  genererPdfFacturePourApercu,
  lierEnForfaitSurLaFacture,
  majLigneDeFacture,
  papierDuTableauDeLaFacture,
  pdfExemplaireAcquitte,
  terminerChantier,
} from "../src/server/repositories/factures";
import { poserReglementRecu } from "../src/server/repositories/paiements-facture";
import { formeQuiSImprime, reglerUnDocument, reprendreLeDevis, sesAllures, validerLesAllures } from "../src/server/repositories/allures-documents";
import { lireObjet } from "../src/server/storage";
import { prixDepuisAchat, REFERENCE_AU_PLUS, type PrixAchatCandidat } from "../src/lib/prix-achat";
import { avecLaForme, avecLaFormeDuDevis } from "../src/lib/reglages-du-papier";
import { formeDeLAppli, formeDeLaFacture, formeLue, lireForme, situationOrdinaire, type FormeEnCases } from "../src/lib/tableau-en-cases";
import { fermerLimiteur } from "../src/server/rate-limit";
import { nettoyerBase, prouverIdentite } from "./_test-db";
import { appliquerRetouchesAction } from "../src/app/chantiers/[id]/devis-complet/actions";
import { serre, texteDuPdf } from "./_simulation-du-dossier";

/**
 * Ce qu'un prix choisi laisse sur sa ligne, par le chemin de
 * `choisirUnPrixDAchatAction` : `prixDepuisAchat`, seul à le dire (son coût
 * selon le régime, la référence nettoyée).
 */
function prixChoisi(c: PrixAchatCandidat) {
  const p = prixDepuisAchat(c, 1, { materiel: "1.00", mainOeuvre: null });
  assert.equal(p.manque, null, `${c.nom} ne se chiffre pas`);
  return { achatRetenu: p.achatRetenu, reference: p.reference };
}

/**
 * LA FACTURE EN CASES ET LA RÉFÉRENCE TAPÉE, EN BASE, sous `atlas_app` (ses
 * réponses du 28 décembre 2026 : *« la A mais […] seulement si dans son devis
 * il garde la forme tableau et que son tableau comporte une ligne réf »*, puis
 * *« Pour la facture faut mettre à la fois la A et la B »*). Les règles vivent
 * dans `test-tableau-en-cases.ts` et `test-reglages-du-papier.ts` ; celle-ci
 * éprouve ce qu'aucune règle pure ne voit : la référence tapée gardée d'un
 * geste à l'autre jusqu'à la facture, la facture qui suit le tableau du devis
 * ou a le sien, son papier, sa forme figée à l'émission, et une autre
 * entreprise qui n'en voit rien.
 */
let echecs = 0;
async function essai(nom: string, fn: () => Promise<void>) {
  try {
    await nettoyerBase();
    await fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}\n    ${(e as Error).message.split("\n").join("\n    ")}`);
  }
}

async function monter(nom: string) {
  const { entreprise, utilisateurId } = await creerEntreprise(
    { nom },
    { email: `fc-${Math.random().toString(36).slice(2)}@essai.local`, nom: "Patron" }
  );
  return { utilisateurId, entrepriseId: entreprise.id, sessionId: await prouverIdentite(utilisateurId) };
}
type Ctx = Awaited<ReturnType<typeof monter>>;

const MAINTENANT = new Date("2026-12-28T09:00:00Z");
const DEV = situationOrdinaire("assujettie", "devis");
const FAC = situationOrdinaire("assujettie", "facture");

/** Son devis lu sur sa photo : une colonne « Réf. », ses intitulés à lui (« Px unitaire »). */
const TABLEAU_DU_DEVIS = (): FormeEnCases => {
  const f = formeLue(
    {
      cases: [{ titre: "NUMERO", largeur: 70 }, { titre: "DATE", largeur: 60 }, { titre: "VALIDITE", largeur: 80 }, { titre: "DEBUT", largeur: 80 }],
      lignes: [
        { titre: "Ref", largeur: 60 },
        { titre: "Désignation", largeur: 250 },
        { titre: "Qté", largeur: 40 },
        { titre: "Px unitaire", largeur: 70 },
        { titre: "Montant H", largeur: 90 },
      ],
      totaux: [{ titre: "Total HT", largeur: 60 }, { titre: "TVA", largeur: 50 }, { titre: "Total TTC", largeur: 60 }],
    },
    DEV
  );
  assert.ok(f);
  return f;
};

/** Sa facture à elle, lue sur la photo de sa facture : ses intitulés (« Reste dû »). */
const TABLEAU_DE_LA_FACTURE = (): FormeEnCases => {
  const f = formeLue(
    {
      cases: [{ titre: "N° facture", largeur: 80 }, { titre: "Date", largeur: 60 }, { titre: "Payable le", largeur: 80 }, { titre: "Devis n°", largeur: 80 }],
      lignes: [
        { titre: "Code article", largeur: 70 },
        { titre: "Libellé", largeur: 240 },
        { titre: "Qté", largeur: 40 },
        { titre: "Prix", largeur: 70 },
        { titre: "Total", largeur: 90 },
      ],
      totaux: [{ titre: "Total HT", largeur: 56 }, { titre: "TVA", largeur: 46 }, { titre: "Total TTC", largeur: 56 }, { titre: "Déjà réglé", largeur: 56 }, { titre: "Reste dû", largeur: 60 }],
    },
    FAC
  );
  assert.ok(f);
  return f;
};

const reglerLaForme = (ctx: Ctx, document: "devis" | "facture", forme: FormeEnCases | null) =>
  reglerUnDocument(ctx, document, (r) => avecLaForme(r, forme));

/** Un chantier chiffré, son devis envoyé, ses lignes portant chacune sa référence. */
async function unDevisEnvoye(ctx: Ctx, references: (string | null)[] = ["HAI40", null]) {
  const client = await creerClient(ctx, { nom: "Valois", civilite: "mme", email: "valois@exemple.fr" });
  const chantier = await creerChantier(ctx, { nom: "Haie", adresseChantier: "5 rue des Lilas", clientId: client.id });
  const libelles = ["Taille de haie", "Évacuation des déchets", "Désherbage"];
  for (const [i, reference] of references.entries()) {
    const l = await ajouterLignePrix(ctx, chantier.id, libelles[i]!, i === 0 ? "300.00" : "80.00");
    if (reference) await modifierLignePrix(ctx, l.id, { reference });
  }
  const devis = await getOuCreerDevisBrouillon(ctx, chantier.id);
  await envoyerDevis(ctx, devis.id);
  return { chantier, devis };
}

const lignesDeLaFacture = (ctx: Ctx, factureId: string) =>
  withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx.select().from(lignesFacture).where(eq(lignesFacture.factureId, factureId)).orderBy(lignesFacture.ordre)
  );
const laFacture = async (ctx: Ctx, id: string) =>
  (await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => tx.select().from(factures).where(eq(factures.id, id))))[0]!;
const page = async (pdf: Uint8Array) => serre(await texteDuPdf(pdf));
const fois = (texte: string, motif: RegExp) => (texte.match(new RegExp(motif.source, "g")) ?? []).length;

async function main() {
  console.log("=== La facture en cases et la référence tapée, en base ===\n");

  // ─── LA RÉFÉRENCE TAPÉE (sa A) ─────────────────────────────────────────────

  await essai("une référence tapée sur la ligne se garde d'un prix retapé, celle d'un fournisseur aussi, retouchée ou non ; un autre article la remplace", async () => {
    const ctx = await monter("Référence tapée");
    const chantier = await creerChantier(ctx, { nom: "Arrosage" });
    const ligne = await ajouterLignePrix(ctx, chantier.id, "Tuyau", "0.00", { quantite: "25" });
    let l = await modifierLignePrix(ctx, ligne.id, { reference: "  PG-150  " });
    assert.equal(l?.reference, "PG-150", "la référence tapée n'est pas nettoyée");
    l = await modifierLignePrix(ctx, ligne.id, { prixUnitaire: "4.20" });
    assert.equal(l?.reference, "PG-150", "un prix retapé a fait tomber la référence qu'il a tapée");
    l = await modifierLignePrix(ctx, ligne.id, { reference: "" });
    assert.equal(l?.reference, null, "une case vidée garde la référence");
    l = await modifierLignePrix(ctx, ligne.id, { reference: "X".repeat(REFERENCE_AU_PLUS + 1) });
    assert.equal(l?.reference, "X".repeat(REFERENCE_AU_PLUS), "une référence plus longue que la case ne s'est pas bornée");
    // Celle d'un fournisseur vient avec son prix, et tombe avec lui.
    const societe = await creerSociete(ctx, "fournisseur", "Négoce du Valois");
    await ajouterPrixAchat(ctx, societe.id, { nom: "Goutteur", reference: "CL-25R", unite: "u", prixHt: "1.10", tauxTva: null, source: "Tapé" });
    const goutteur = (await prixAchatCandidats(ctx)).find((c) => c.nom === "Goutteur")!;
    l = await modifierLignePrix(ctx, ligne.id, { prixUnitaire: "1.50" }, prixChoisi(goutteur));
    assert.equal(l?.reference, "CL-25R");
    // Il la retouche sous le fournisseur, puis retape le prix : la mention tombe, sa référence reste.
    l = await modifierLignePrix(ctx, ligne.id, { reference: "CL-25R-B" });
    l = await modifierLignePrix(ctx, ligne.id, { prixUnitaire: "1.80" });
    assert.equal(l?.achatRetenu, null, "la mention du fournisseur est restée sous un prix retapé");
    assert.equal(l?.reference, "CL-25R-B", "un prix retapé a effacé la référence qu'il avait retouchée");
    // Un autre article choisi pose la sienne, ou aucune.
    await ajouterPrixAchat(ctx, societe.id, { nom: "Bouchon", reference: null, unite: "u", prixHt: "0.20", tauxTva: null, source: "Tapé" });
    const bouchon = (await prixAchatCandidats(ctx)).find((c) => c.nom === "Bouchon")!;
    l = await modifierLignePrix(ctx, ligne.id, { prixUnitaire: "0.30" }, prixChoisi(bouchon));
    assert.equal(l?.reference, null, "un article sans référence a gardé celle du précédent");
  });

  // La seconde revue du 28 décembre 2026 : l'action des retouches dictées
  // rendait ses lignes champ par champ, sans la référence ; l'écran s'y
  // recalait, la case Réf. vide, et le premier passage l'effaçait en base.
  await essai("une retouche dictée rend ses lignes entières : la référence, l'unité et la catégorie repartent à l'écran", async () => {
    const ctx = await monter("Dictée");
    const chantier = await creerChantier(ctx, { nom: "Haie" });
    const ligne = await ajouterLignePrix(ctx, chantier.id, "Taille de haie", "300.00", { quantite: "25", prixUnitaire: "12.00", unite: "m" });
    await modifierLignePrix(ctx, ligne.id, { reference: "HAI40", tauxTva: "10.00" });
    process.env.AUTH_TEST_UTILISATEUR_ID = ctx.utilisateurId;
    try {
      const r = await appliquerRetouchesAction(chantier.id, [{ type: "libelle", ligneId: ligne.id, libelle: "Taille de haie champêtre" }]);
      const rendue = r.lignes.find((l) => l.id === ligne.id);
      const enBase = (await listerLignesPrix(ctx, chantier.id)).find((l) => l.id === ligne.id)!;
      assert.equal(rendue?.libelle, "Taille de haie champêtre", "la retouche dictée ne s'est pas faite");
      assert.equal(enBase.reference, "HAI40", "la retouche dictée a effacé la référence en base");
      assert.equal(rendue?.reference, enBase.reference, "la retouche dictée rend la ligne sans sa référence");
      assert.ok(enBase.unite && enBase.tauxTva, "la ligne de l'essai n'a ni unité ni catégorie : l'essai ne mesure rien");
      assert.equal(rendue?.unite, enBase.unite, "la retouche dictée rend la ligne sans son unité");
      assert.equal(rendue?.tauxTva, enBase.tauxTva, "la retouche dictée rend la ligne sans sa catégorie");
    } finally {
      delete process.env.AUTH_TEST_UTILISATEUR_ID;
    }
  });

  await essai("reprise sur un autre chantier : chaque ligne garde la référence de son article, tapée ou venue du fournisseur", async () => {
    const ctx = await monter("Reprise");
    const depuis = await creerChantier(ctx, { nom: "L'an dernier" });
    const vers = await creerChantier(ctx, { nom: "Cette année" });
    const tapee = await ajouterLignePrix(ctx, depuis.id, "Programmateur", "120.00");
    await modifierLignePrix(ctx, tapee.id, { reference: "PROG-6" });
    const societe = await creerSociete(ctx, "fournisseur", "Négoce du Valois");
    await ajouterPrixAchat(ctx, societe.id, { nom: "Goutteur", reference: "CL-25R", unite: "u", prixHt: "1.10", tauxTva: null, source: "Tapé" });
    const achetee = await ajouterLignePrix(ctx, depuis.id, "Goutteur", "0.00");
    await modifierLignePrix(ctx, achetee.id, { prixUnitaire: "1.50" }, prixChoisi((await prixAchatCandidats(ctx)).find((c) => c.nom === "Goutteur")!));
    await reprendreLesLignesPrix(ctx, depuis.id, vers.id);
    const reprises = await listerLignesPrix(ctx, vers.id);
    assert.deepEqual(
      reprises.map((l) => [l.libelle, l.reference]),
      [["Programmateur", "PROG-6"], ["Goutteur", "CL-25R"]],
      "la reprise a perdu la référence de l'article"
    );
  });

  await essai("la facture née du devis porte la référence de chaque ligne ; sa case se corrige et se vide", async () => {
    const ctx = await monter("Facture référencée");
    const { chantier, devis } = await unDevisEnvoye(ctx);
    const duDevis = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
      tx.select({ reference: lignesDevis.reference }).from(lignesDevis).where(eq(lignesDevis.devisId, devis.id)).orderBy(lignesDevis.ordre)
    );
    assert.deepEqual(duDevis.map((l) => l.reference), ["HAI40", null], "la référence n'est pas descendue au devis");
    const f = await terminerChantier(ctx, chantier.id, MAINTENANT);
    let lignes = await lignesDeLaFacture(ctx, f.id);
    assert.deepEqual(lignes.map((l) => l.reference), ["HAI40", null], "la facture a perdu la référence du devis");
    const r = await majLigneDeFacture(ctx, f.id, lignes[1]!.id, { reference: " EV-3 " });
    assert.ok(r.ok);
    await majLigneDeFacture(ctx, f.id, lignes[0]!.id, { reference: "" });
    // Un autre champ touché ne la change pas.
    await majLigneDeFacture(ctx, f.id, lignes[1]!.id, { quantite: "2" });
    lignes = await lignesDeLaFacture(ctx, f.id);
    assert.deepEqual(lignes.map((l) => l.reference), [null, "EV-3"]);
  });

  await essai("liée en forfait sur la facture puis déliée, chaque ligne garde sa référence", async () => {
    const ctx = await monter("Forfait");
    const { chantier } = await unDevisEnvoye(ctx, ["HAI40", "EV-3"]);
    const f = await terminerChantier(ctx, chantier.id, MAINTENANT);
    const lignes = await lignesDeLaFacture(ctx, f.id);
    const lie = await lierEnForfaitSurLaFacture(ctx, f.id, lignes.map((l) => l.id));
    assert.ok(lie.ok, "ok" in lie && !lie.ok ? lie.raison : "");
    const delie = await delierLeForfaitDeLaFacture(ctx, f.id, lie.ecrites[0]!);
    assert.ok(delie.ok);
    assert.deepEqual((await lignesDeLaFacture(ctx, f.id)).map((l) => l.reference), ["HAI40", "EV-3"], "le forfait délié a perdu les références");
  });

  // ─── LA FACTURE : COMME LE DEVIS, OU LA SIENNE (sa A et sa B) ─────────────

  await essai("sans réglage à elle, la facture suit le tableau du devis validé ; « Comme le devis » le reprend, « Forme Cause » l'en sort", async () => {
    const ctx = await monter("Comme le devis");
    assert.equal(await formeQuiSImprime(ctx, "facture"), null, "une facture neuve n'est pas en forme Cause");
    await reglerLaForme(ctx, "devis", TABLEAU_DU_DEVIS());
    assert.equal(await formeQuiSImprime(ctx, "facture"), null, "le tableau du devis part sur la facture avant « Valider »");
    await validerLesAllures(ctx);
    assert.deepEqual(await formeQuiSImprime(ctx, "facture"), formeDeLaFacture(TABLEAU_DU_DEVIS()), "la facture ne suit pas le tableau du devis");
    assert.equal((await sesAllures(ctx)).reglages.facture.formeDuDevis, true);
    // Une entreprise dont la facture n'a pas encore sa ligne (« Valider » la
    // lui donne) : le repli suit le devis lui aussi.
    await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => tx.delete(alluresDocuments).where(eq(alluresDocuments.document, "facture")));
    assert.deepEqual(await formeQuiSImprime(ctx, "facture"), formeDeLaFacture(TABLEAU_DU_DEVIS()), "sans sa ligne, la facture ne suit pas le devis");
    assert.equal((await sesAllures(ctx)).reglages.facture.formeDuDevis, true, "sans sa ligne, l'écran ne dit pas « Comme le devis »");
    // « Forme Cause » sur la facture, puis « Comme le devis » : son choix, à « Valider ».
    await reglerLaForme(ctx, "facture", null);
    await validerLesAllures(ctx);
    assert.equal(await formeQuiSImprime(ctx, "facture"), null, "la forme Cause de la facture suit encore le devis");
    // Sa ligne rangée avant la 0278, sans le mot : il n'a rien choisi, elle suit le devis.
    await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
      tx.update(alluresDocuments).set({ reglages: sql`${alluresDocuments.reglages} - 'formeDuDevis'` }).where(eq(alluresDocuments.document, "facture"))
    );
    assert.deepEqual(await formeQuiSImprime(ctx, "facture"), formeDeLaFacture(TABLEAU_DU_DEVIS()), "une facture rangée avant la 0278 ne suit pas le devis");
    await reglerLaForme(ctx, "facture", null);
    await validerLesAllures(ctx);
    assert.deepEqual(await formeQuiSImprime(ctx, "devis"), TABLEAU_DU_DEVIS(), "le devis a perdu son tableau");
    await reglerUnDocument(ctx, "facture", avecLaFormeDuDevis);
    await validerLesAllures(ctx);
    assert.deepEqual(await formeQuiSImprime(ctx, "facture"), formeDeLaFacture(TABLEAU_DU_DEVIS()));
    // « La même chose pour la facture » la fait suivre aussi.
    await reglerLaForme(ctx, "facture", null);
    const r = await reprendreLeDevis(ctx);
    assert.equal(r.allures.reglages.facture.formeDuDevis, true, "« La même chose pour la facture » ne lui donne pas le tableau du devis");
  });

  await essai("sa facture à elle : son tableau lu, relu à ses cases ; le devis garde le sien", async () => {
    const ctx = await monter("La sienne");
    await reglerLaForme(ctx, "devis", TABLEAU_DU_DEVIS());
    await reglerLaForme(ctx, "facture", TABLEAU_DE_LA_FACTURE());
    await validerLesAllures(ctx);
    const sienne = await formeQuiSImprime(ctx, "facture");
    assert.deepEqual(sienne, TABLEAU_DE_LA_FACTURE());
    assert.deepEqual(sienne?.totaux.colonnes.map((c) => c.donnee), ["ht", "tva", "ttc", "acompte", "net"]);
    assert.deepEqual(await formeQuiSImprime(ctx, "devis"), TABLEAU_DU_DEVIS(), "le tableau de la facture a pris celui du devis");
    // Le devis change de tableau : la facture qui a le sien n'en bouge pas.
    await reglerLaForme(ctx, "devis", formeDeLAppli(DEV));
    await validerLesAllures(ctx);
    assert.deepEqual(await formeQuiSImprime(ctx, "facture"), TABLEAU_DE_LA_FACTURE(), "la facture qui a son tableau a suivi le devis");
  });

  await essai("la base refuse une forme de facture qui n'est pas un objet ; une donnée du devis ne s'y relit pas", async () => {
    const ctx = await monter("Base");
    const { chantier } = await unDevisEnvoye(ctx);
    const f = await terminerChantier(ctx, chantier.id, MAINTENANT);
    await assert.rejects(
      withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => tx.update(factures).set({ docForme: [1, 2] }).where(eq(factures.id, f.id))),
      "la base a pris une forme qui n'est pas un objet"
    );
    await assert.rejects(
      withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => tx.update(lignesFacture).set({ reference: "R".repeat(REFERENCE_AU_PLUS + 1) }).where(eq(lignesFacture.factureId, f.id))),
      "la base a pris une référence plus longue que la case"
    );
    const devisSurLaFacture = lireForme(JSON.parse(JSON.stringify(TABLEAU_DU_DEVIS())), "facture");
    assert.ok(!devisSurLaFacture?.cases.colonnes.some((c) => c.donnee === "validite" || c.donnee === "debut"), "la validité du devis se relit sur une facture");
  });

  // ─── SON PAPIER ────────────────────────────────────────────────────────────

  await essai("sa facture en cases : ses cases, sa référence, l'acompte reçu et le net dans la bande, une seule fois ; le tampon quand tout est réglé", async () => {
    const ctx = await monter("Papier");
    const { chantier } = await unDevisEnvoye(ctx);
    const f = await terminerChantier(ctx, chantier.id, MAINTENANT);
    const cause = await page(await genererPdfFacturePourApercu(ctx, f.id));
    assert.doesNotMatch(cause, /Restedû|HAI40/, "la forme Cause écrit les intitulés de son tableau ou la référence");
    assert.equal(fois(cause, /Netàpayer/), 1);

    await reglerLaForme(ctx, "facture", TABLEAU_DE_LA_FACTURE());
    await validerLesAllures(ctx);
    let enCases = await page(await genererPdfFacturePourApercu(ctx, f.id));
    assert.match(enCases, /Codearticle/, "ses intitulés ne s'impriment pas");
    assert.match(enCases, /HAI40/, "la référence de la ligne ne s'imprime pas");
    assert.match(enCases, /Payablele/);
    assert.match(enCases, /Restedû/, "le net à payer n'est pas dans la bande");
    assert.equal(fois(enCases, /Netàpayer/), 0, "« Net à payer » s'imprime en plus du sien, sous la bande");
    assert.match(enCases, /456,00€/, "le total TTC manque");

    const avance = await poserReglementRecu(ctx, f.id, { date: "2026-12-20", montant: "100", moyen: "virement", numero: null });
    assert.ok(avance.ok);
    enCases = await page(await genererPdfFacturePourApercu(ctx, f.id));
    // La bande, case par case : HT, TVA, TTC, déjà réglé, reste dû.
    assert.match(enCases, /Restedû380,00€76,00€456,00€100,00€356,00€/, "l'acompte reçu ou le net manque à sa case");
    assert.doesNotMatch(enCases, /ACQUITTÉE/, "le tampon se pose avant le dernier règlement");
    await poserReglementRecu(ctx, f.id, { date: "2026-12-22", montant: "356", moyen: "virement", numero: null });
    enCases = await page(await genererPdfFacturePourApercu(ctx, f.id));
    assert.match(enCases, /ACQUITTÉE/, "le tampon manque à la facture en cases réglée");
    assert.match(enCases, /0,00€/);
  });

  await essai("ce qu'elle facture s'imprime dans sa case, une fois, comme dans les références de la forme Cause ; sans réponse, rien ne l'invente", async () => {
    const sansReponse = await monter("Sans réponse");
    const muette = await terminerChantier(sansReponse, (await unDevisEnvoye(sansReponse)).chantier.id, MAINTENANT);
    await reglerLaForme(sansReponse, "facture", TABLEAU_DE_LA_FACTURE());
    await validerLesAllures(sansReponse);
    // Sa case est dans son tableau (ses factures le diront toutes), vide tant qu'il n'a pas répondu.
    assert.doesNotMatch(await page(await genererPdfFacturePourApercu(sansReponse, muette.id)), /Prestationsdeservices|Livraisonsdebiens/, "une facture qui ne dit pas ce qu'elle facture l'invente");

    const ctx = await monter("Ses prestations");
    // Figée à la création de la facture (`entrepriseCeQueVousFacturez`) : dite avant.
    await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
      tx.update(entreprises).set({ ceQueVousFacturez: "prestations" }).where(eq(entreprises.id, ctx.entrepriseId))
    );
    const f = await terminerChantier(ctx, (await unDevisEnvoye(ctx)).chantier.id, MAINTENANT);
    const cause = await page(await genererPdfFacturePourApercu(ctx, f.id));
    assert.equal(fois(cause, /Prestationsdeservices/), 1, "la forme Cause n'écrit pas ce qu'elle facture");
    await reglerLaForme(ctx, "facture", TABLEAU_DE_LA_FACTURE());
    await validerLesAllures(ctx);
    const enCases = await page(await genererPdfFacturePourApercu(ctx, f.id));
    assert.match(enCases, /Opérations/, "la facture en cases n'a pas la case de ce qu'elle facture");
    assert.equal(fois(enCases, /Prestationsdeservices/), 1, "ce qu'elle facture manque à sa case, ou s'y écrit deux fois");
    assert.match(enCases, /Codearticle/, "son tableau ne s'imprime plus");
  });

  await essai("comme le devis, sa facture imprime le tableau du devis à ses cases : « Px unitaire », l'échéance, le net ajouté", async () => {
    const ctx = await monter("Papier du devis");
    const { chantier } = await unDevisEnvoye(ctx);
    await reglerLaForme(ctx, "devis", TABLEAU_DU_DEVIS());
    await validerLesAllures(ctx);
    const f = await terminerChantier(ctx, chantier.id, MAINTENANT);
    const t = await page(await genererPdfFacturePourApercu(ctx, f.id));
    assert.match(t, /Pxunitaire/, "la facture n'imprime pas le tableau du devis");
    assert.match(t, /Échéance/, "la validité du devis n'est pas devenue l'échéance");
    assert.doesNotMatch(t, /VALIDITE|DEBUT/, "un intitulé du devis seul s'imprime sur la facture");
    assert.match(t, /Netàpayer/, "le net à payer manque à la facture qui suit le devis");
    assert.match(t, /HAI40/);
  });

  await essai("émise, sa forme part avec elle : l'exemplaire acquitté la garde quand il en change ; une facture d'avant reste à la forme Cause", async () => {
    const ctx = await monter("Émise");
    const ancienne = await unDevisEnvoye(ctx);
    const avant = await terminerChantier(ctx, ancienne.chantier.id, MAINTENANT);
    await emettreFacture(ctx, avant.id, MAINTENANT);
    assert.equal((await laFacture(ctx, avant.id)).docForme, null, "une facture à la forme Cause a figé une forme");

    await reglerLaForme(ctx, "facture", TABLEAU_DE_LA_FACTURE());
    await validerLesAllures(ctx);
    const { chantier } = await unDevisEnvoye(ctx);
    const f = await terminerChantier(ctx, chantier.id, MAINTENANT);
    await emettreFacture(ctx, f.id, MAINTENANT);
    const emise = await laFacture(ctx, f.id);
    assert.deepEqual(lireForme(emise.docForme, "facture"), TABLEAU_DE_LA_FACTURE(), "la forme n'est pas figée à l'émission");
    const archivee = await page(new Uint8Array(await lireObjet(emise.pdfStorageKey!)));
    assert.match(archivee, /Restedû/, "la pièce archivée n'est pas en cases");
    assert.match(archivee, /HAI40/);

    // Il revient à la forme Cause : ce qui est parti ne change pas.
    await reglerLaForme(ctx, "facture", null);
    await validerLesAllures(ctx);
    const acquittee = async (id: string) =>
      page(await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => pdfExemplaireAcquitte(tx, ctx.entrepriseId, await laFacture(ctx, id))));
    const exemplaire = await acquittee(f.id);
    assert.match(exemplaire, /Restedû/, "l'exemplaire acquitté a pris la forme d'aujourd'hui");
    assert.match(exemplaire, /HAI40/);
    // Et l'inverse : l'ancienne, partie à la forme Cause, ne passe pas en cases.
    await reglerLaForme(ctx, "facture", TABLEAU_DE_LA_FACTURE());
    await validerLesAllures(ctx);
    assert.doesNotMatch(await acquittee(avant.id), /Restedû|HAI40/, "une facture partie à la forme Cause passe en cases");
  });

  // ─── « VOTRE TABLEAU » DE LA FACTURE, ET UNE AUTRE ENTREPRISE ──────────────

  await essai("« Votre tableau » de la facture : sa vraie facture, brouillon compris ; sans facture rien ; une autre entreprise rien de lui", async () => {
    const ctx = await monter("Votre tableau");
    assert.equal(await papierDuTableauDeLaFacture(ctx), null, "sans facture, une page d'exemple s'est montrée");
    const { chantier } = await unDevisEnvoye(ctx);
    await terminerChantier(ctx, chantier.id, MAINTENANT);
    await reglerLaForme(ctx, "facture", TABLEAU_DE_LA_FACTURE());
    const p = await papierDuTableauDeLaFacture(ctx);
    assert.ok(p);
    // Sa facture lue n'a pas de case TVA : la page n'en pose pas.
    assert.deepEqual(p.parties.map((x) => x.partie).sort(), ["cases", "lignes", "totaux"], "les parties de la page manquent");
    assert.match(await page(p.pdf), /Restedû/, "la page de « Votre tableau » ne montre pas son brouillon");

    const autre = await monter("Une autre");
    assert.equal(await papierDuTableauDeLaFacture(autre), null, "une autre entreprise voit sa facture");
    assert.equal(await formeQuiSImprime(autre, "facture"), null, "une autre entreprise imprime sa forme");
    assert.equal(await formeQuiSImprime(ctx, "facture"), null, "son brouillon s'imprime avant « Valider »");
  });
}

main()
  .catch((e) => {
    echecs++;
    console.error(e);
  })
  .finally(async () => {
    await fermerLimiteur();
    await pool.end();
    console.log(`\n${echecs === 0 ? "✅" : "❌"} ${echecs} échec(s).`);
    process.exit(echecs === 0 ? 0 : 1);
  });
