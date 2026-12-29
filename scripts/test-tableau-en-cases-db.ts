import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import { pool } from "../src/server/db/client";
import { entreprises, lignesDevis } from "../src/server/db/schema";
import { withEntreprise } from "../src/server/db/with-entreprise";
import { allureDesDocuments, creerEntreprise, mettreAJourEntreprise } from "../src/server/repositories/entreprises";
import { creerChantier } from "../src/server/repositories/chantiers";
import { creerClient } from "../src/server/repositories/clients";
import { ajouterMateriel } from "../src/server/repositories/materiel";
import { ajouterPrixAchat, creerSociete, reglerMarge } from "../src/server/repositories/fournisseurs-partenaires";
import { ajouterLignePrix, delierLeForfait, lierEnForfait, listerLignesPrix, modifierLignePrix } from "../src/server/repositories/lignes-prix";
import {
  envoyerDevis,
  genererDevisSansPrix,
  genererPdfPourApercu,
  getOuCreerDevisBrouillon,
  papierDuTableau,
  papierPourPlacerLeLogo,
} from "../src/server/repositories/devis";
import { emettreFacture, genererPdfFacturePourApercu, terminerChantier } from "../src/server/repositories/factures";
import { appliquerPropositionPrix } from "../src/server/chiffrage/appliquer-proposition";
import { achatQuiChiffreLAjout } from "../src/server/chiffrage/ajouts-dictes";
import { reglerUnDocument, reprendreLeDevis, sesAllures, sesReglages, validerLesAllures } from "../src/server/repositories/allures-documents";
import { choisirUnPrix, essayerUnPrix } from "./_prix-choisi";
import { avecLaForme } from "../src/lib/reglages-du-papier";
import { basculerLaTva, formeDeLaFacture, formeLue, situationOrdinaire, type FormeEnCases } from "../src/lib/tableau-en-cases";
import { fermerLimiteur } from "../src/server/rate-limit";
import { nettoyerBase, prouverIdentite } from "./_test-db";
import { pagesDuPdf, serre, texteDuPdf } from "./_simulation-du-dossier";

/**
 * LE TABLEAU EN CASES, EN BASE, sous `atlas_app` (sa planche du 27 décembre
 * 2026, `appli/soignee/reprendre-son-devis.html`). `test-tableau-en-cases.ts`
 * tient les règles ; celle-ci, ce qu'aucune règle pure ne voit : la forme
 * rangée dans le brouillon, imprimée à « Valider » (`entreprises.doc_forme`),
 * gardée hors de la facture, relue telle quelle, et la référence d'un article
 * suivie du prix fournisseur jusqu'à la ligne du devis, par les trois chemins
 * qui chiffrent une ligne (le choix à la main, la proposition dictée, l'ajout
 * dicté), puis à travers un forfait.
 */
let echecs = 0;
async function essai(nom: string, fn: () => Promise<void>) {
  try {
    await nettoyerBase();
    await fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

async function monter(nom: string) {
  const { entreprise, utilisateurId } = await creerEntreprise(
    { nom },
    { email: `tc-${Math.random().toString(36).slice(2)}@essai.local`, nom: "Patron" }
  );
  return { utilisateurId, entrepriseId: entreprise.id, sessionId: await prouverIdentite(utilisateurId) };
}
type Ctx = Awaited<ReturnType<typeof monter>>;

const FORME = (): FormeEnCases => {
  const f = formeLue(
    {
      cases: [{ titre: "NUMERO", largeur: 58 }, { titre: "DATE", largeur: 58 }, { titre: "REFERENCE", largeur: 58 }],
      lignes: [
        { titre: "Ref", largeur: 52 },
        { titre: "Désignation", largeur: 265 },
        { titre: "Qté", largeur: 36 },
        { titre: "Px unitaire", largeur: 64 },
        { titre: "Montant H", largeur: 86 },
      ],
      totaux: [{ titre: "Total HT", largeur: 52 }, { titre: "TVA", largeur: 44 }, { titre: "NET A PAYER", largeur: 60 }],
    },
    situationOrdinaire("assujettie", "devis")
  );
  assert.ok(f);
  return f;
};

/** Ce que « Valider » a imprimé : la colonne de son devis, telle que la base la garde. */
const docForme = async (ctx: Ctx) =>
  (
    await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
      tx.select({ forme: entreprises.docForme }).from(entreprises).where(eq(entreprises.id, ctx.entrepriseId))
    )
  )[0]?.forme ?? null;

// La règle même de « Votre tableau » et de la photo (`avecLaForme`).
const regler = (ctx: Ctx, forme: FormeEnCases | null) => reglerUnDocument(ctx, "devis", (r) => avecLaForme(r, forme));

async function main() {
  console.log("=== Le tableau en cases, en base ===\n");

  await essai("la forme réglée attend « Valider » : ses devis gardent la forme Cause jusque-là", async () => {
    const ctx = await monter("Brouillon");
    const c = await regler(ctx, FORME());
    assert.ok(c);
    assert.deepEqual(c.allures.aValider, ["devis"]);
    assert.equal(await docForme(ctx), null, "la forme s'imprime avant « Valider »");
    assert.deepEqual((await sesReglages(ctx, "devis")).forme, FORME(), "le brouillon a perdu la forme");
  });

  await essai("« Valider » l'imprime ; relue de la base, c'est la même, gestes compris", async () => {
    const ctx = await monter("Valide");
    const forme = basculerLaTva(FORME());
    await regler(ctx, forme);
    const v = await validerLesAllures(ctx);
    assert.deepEqual(v.allures.aValider, []);
    assert.deepEqual(await docForme(ctx), forme);
    assert.deepEqual((await sesAllures(ctx)).reglages.devis.forme, forme, "l'écran ne relit pas la forme validée");
  });

  // Sa réponse du 28 décembre 2026 (*« Pour la facture faut mettre à la fois
  // la A et la B »*) : sans tableau à elle, la facture suit celui du devis,
  // relu à ses cases (`formeDeLaFacture`). Le tableau ne se recopie pas sur
  // elle : il se résout à l'impression, et le devis qui change l'emmène.
  await essai("« La même chose pour la facture » lui fait suivre le tableau du devis, lu à ses cases ; validée, il s'imprime sur elle", async () => {
    const ctx = await monter("Facture");
    await regler(ctx, FORME());
    const r = await reprendreLeDevis(ctx);
    assert.equal(r.allures.reglages.facture.forme, null, "le tableau du devis s'est recopié sur la facture");
    assert.equal(r.allures.reglages.facture.formeDuDevis, true, "« La même chose » ne la fait pas suivre le devis");
    assert.deepEqual((await sesReglages(ctx, "facture")).forme, formeDeLaFacture(FORME()), "l'aperçu de la facture n'a pas le tableau du devis");
    await validerLesAllures(ctx);
    assert.deepEqual((await sesReglages(ctx, "facture")).forme, formeDeLaFacture(FORME()));
    assert.deepEqual((await sesReglages(ctx, "devis")).forme, FORME(), "le devis a perdu son tableau");
  });

  await essai("une facture sans réglage à elle suit le tableau validé du devis : l'écran, le papier ; un tableau du devis non validé ne la touche pas", async () => {
    const ctx = await monter("Facture sans ligne");
    await regler(ctx, FORME());
    const papier = async () => (await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) => allureDesDocuments(tx, ctx.entrepriseId, "facture"))).forme;
    assert.equal(await papier(), null, "le tableau du devis non validé s'imprime sur la facture");
    await validerLesAllures(ctx);
    assert.equal((await sesAllures(ctx)).reglages.facture.formeDuDevis, true, "« Mon papier » ne dit pas que la facture suit le devis");
    assert.deepEqual(await papier(), formeDeLaFacture(FORME()), "le papier de la facture n'a pas le tableau du devis");
    // Le devis change de tableau : la facture qui le suit change avec lui.
    await regler(ctx, basculerLaTva(FORME()));
    await validerLesAllures(ctx);
    assert.deepEqual(await papier(), formeDeLaFacture(basculerLaTva(FORME())), "la facture garde l'ancien tableau du devis");
    assert.deepEqual(await docForme(ctx), basculerLaTva(FORME()), "la forme du devis s'est perdue");
  });

  await essai("« Garder la forme Cause » après un tableau validé : la colonne revient à vide", async () => {
    const ctx = await monter("Retour");
    await regler(ctx, FORME());
    await validerLesAllures(ctx);
    await regler(ctx, null);
    assert.deepEqual(await docForme(ctx), FORME(), "la forme Cause s'imprime avant « Valider »");
    await validerLesAllures(ctx);
    assert.equal(await docForme(ctx), null);
  });

  // `entreprises` n'a pas de RLS : chaque requête du dépôt y nomme
  // l'entreprise en toutes lettres (`allures-documents.ts`, la fuite du logo du
  // 29 août 2026). C'est ce chemin qui s'éprouve ici.
  await essai("validée, la forme part sur ses devis, référence comprise ; sur sa facture qui le suit ; ni avant « Valider », ni sur la feuille de chantier ou une autre entreprise", async () => {
    const ctx = await monter("Papier en cases");
    const client = await creerClient(ctx, { nom: "Valois", civilite: "mme", email: "v@exemple.fr" });
    const chantier = await creerChantier(ctx, { nom: "Haie", adresseChantier: "5 rue des Lilas", clientId: client.id });
    await ajouterLignePrix(ctx, chantier.id, "Taille de haie", "300.00");
    const devis = await getOuCreerDevisBrouillon(ctx, chantier.id);
    await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
      tx.update(lignesDevis).set({ reference: "HAI40" }).where(eq(lignesDevis.devisId, devis.id))
    );
    const page = async () => serre(await texteDuPdf(await genererPdfPourApercu(ctx, devis.id)));
    // « NET A PAYER » et « Px unitaire » sont ses intitulés lus : la forme Cause ne les écrit jamais.
    assert.doesNotMatch(await page(), /NETAPAYER|Pxunitaire/, "un devis sans forme réglée sort en cases");
    await regler(ctx, FORME());
    assert.doesNotMatch(await page(), /NETAPAYER/, "la forme s'imprime avant « Valider »");
    const aPlacer = await papierPourPlacerLeLogo(ctx);
    assert.equal(aPlacer?.enTete.ensemble, true, "« Placer mon logo » ne montre pas la forme qu'il règle");
    assert.match(serre(await texteDuPdf(aPlacer.pdf)), /NETAPAYER/);
    await validerLesAllures(ctx);
    const enCases = await page();
    assert.match(enCases, /NETAPAYER/, "la forme validée ne part pas sur l'aperçu");
    assert.match(enCases, /Pxunitaire/);
    assert.match(enCases, /HAI40/, "la référence de la ligne ne s'imprime pas");
    assert.match(enCases, /300,00€/);
    assert.doesNotMatch(serre(await texteDuPdf((await genererDevisSansPrix(ctx, chantier.id))!)), /NETAPAYER|Pxunitaire/, "la feuille de chantier prend la forme");
    const autre = await monter("Une autre");
    const sonClient = await creerClient(autre, { nom: "Morel", civilite: "mr", email: "m@exemple.fr" });
    const sonChantier = await creerChantier(autre, { nom: "Gazon", adresseChantier: "2 rue Haute", clientId: sonClient.id });
    await ajouterLignePrix(autre, sonChantier.id, "Tonte", "80.00");
    const sonDevis = await getOuCreerDevisBrouillon(autre, sonChantier.id);
    assert.doesNotMatch(serre(await texteDuPdf(await genererPdfPourApercu(autre, sonDevis.id))), /NETAPAYER/, "une autre entreprise prend sa forme");
    await envoyerDevis(ctx, devis.id);
    const MAINTENANT = new Date("2026-12-27T09:00:00Z");
    const facture = await terminerChantier(ctx, chantier.id, MAINTENANT);
    await emettreFacture(ctx, facture.id, MAINTENANT);
    // La facture suit le tableau du devis (sa réponse du 28 décembre 2026).
    const surLaFacture = serre(await texteDuPdf(await genererPdfFacturePourApercu(ctx, facture.id)));
    assert.match(surLaFacture, /Pxunitaire/, "la facture n'imprime pas le tableau du devis");
    assert.match(surLaFacture, /HAI40/, "la référence ne s'imprime pas sur la facture");
  });

  await essai("son vrai devis en cases porte ses coordonnées au bas de chaque page, l'artisan comme la société, et son numéro de page à droite", async () => {
    // Deux situations : un artisan aux coordonnées courtes, une société à l'en-tête chargé.
    const situations = [
      {
        nom: "Jardins Valois",
        identite: { adresse: "5 rue des Lilas, 44000 Nantes", siret: "12345678200127", telephone: "0612345678", email: "contact@valois.fr" },
        mots: ["JardinsValois", "5ruedesLilas", "12345678200127", "contact@valois.fr"],
      },
      {
        nom: "Les Jardins de la Vallée de l'Erdre et du Cens",
        identite: {
          formeJuridique: "SARL",
          capitalSocial: "150000.00",
          villeRcs: "Nantes",
          adresse: "12 boulevard des Professionnels de l'Horticulture, ZA de la Grande Lande, 44119 Treillières",
          siret: "12345678200127",
          numeroRm: "RM 44 123 456 789",
          numeroTva: "FR11123456782",
          telephone: "0612345678",
          email: "contact.jardins-vallee-erdre@exemple-de-domaine.fr",
        },
        mots: ["LesJardinsdelaVallée", "capitalde150000", "RCSNantes", "ZAdelaGrandeLande", "RM44123456789", "FR11123456782"],
      },
    ];
    // La place qu'aucun texte posé n'atteint : 50 points au bas de la page.
    const BAS_RESERVE = 50;
    const corps: number[] = [];
    for (const situation of situations) {
      const ctx = await monter(situation.nom);
      await mettreAJourEntreprise(ctx, situation.identite);
      const client = await creerClient(ctx, { nom: "Valois", civilite: "mme", email: "v@exemple.fr" });
      const chantier = await creerChantier(ctx, { nom: "Jardin", adresseChantier: "5 rue des Lilas", clientId: client.id });
      for (let i = 1; i <= 40; i++) await ajouterLignePrix(ctx, chantier.id, `Poste ${i}`, "10.00");
      const devis = await getOuCreerDevisBrouillon(ctx, chantier.id);
      await regler(ctx, FORME());
      await validerLesAllures(ctx);
      const pages = (await pagesDuPdf(await genererPdfPourApercu(ctx, devis.id))).filter((textes) =>
        textes.some((t) => /^Poste \d+$/.test(t.texte) || t.texte === "NET A PAYER")
      );
      assert.ok(pages.length >= 2, `${situation.nom} : ${pages.length} page de devis, rien à éprouver sur chaque page`);
      for (const textes of pages) {
        const page = textes[0]!.page;
        const numero = textes.filter((t) => /^Page \d+ \/ \d+$/.test(t.texte));
        assert.equal(numero.length, 1, `${situation.nom}, page ${page} : ${numero.length} numéro de page`);
        assert.ok(numero[0]!.x > 595 / 2, `${situation.nom}, page ${page} : le numéro n'est pas à droite`);
        const bande = textes.filter((t) => !numero.includes(t) && t.y <= BAS_RESERVE);
        const tout = serre(bande.map((t) => t.texte).join(" "));
        for (const mot of situation.mots) assert.ok(tout.includes(mot), `${situation.nom}, page ${page} : « ${mot} » manque au bas de la page (${tout})`);
        const haut = Math.max(...bande.map((t) => t.y + t.taille));
        assert.ok(haut <= BAS_RESERVE + 0.5, `${situation.nom}, page ${page} : ses coordonnées montent à ${haut.toFixed(1)} points`);
        const dessus = textes.filter((t) => !bande.includes(t) && !numero.includes(t) && t.y - 2 < haut);
        assert.deepEqual(dessus.map((t) => t.texte), [], `${situation.nom}, page ${page} : le devis descend sur ses coordonnées`);
        corps.push(bande[0]!.taille);
      }
    }
    // L'artisan les a à 8 points ; la société, plus chargée, plus petites.
    assert.ok(corps[corps.length - 1]! < corps[0]!, `les deux situations ont le même corps (${corps.join(", ")})`);
  });

  await essai("« Votre tableau » montre le brouillon sans l'imprimer : sans devis rien, la forme Cause sans cadre, une autre entreprise sans rien de lui", async () => {
    const ctx = await monter("Papier du tableau");
    assert.equal(await papierDuTableau(ctx), null, "sans devis, une page d'exemple s'est montrée");
    const client = await creerClient(ctx, { nom: "Valois", civilite: "mme", email: "v@exemple.fr" });
    const chantier = await creerChantier(ctx, { nom: "Haie", adresseChantier: "5 rue des Lilas", clientId: client.id });
    await ajouterLignePrix(ctx, chantier.id, "Taille de haie", "300.00");
    const devis = await getOuCreerDevisBrouillon(ctx, chantier.id);
    const apercu = async () => serre(await texteDuPdf(await genererPdfPourApercu(ctx, devis.id)));
    const montre = async (c: Ctx) => {
      const p = await papierDuTableau(c);
      assert.ok(p, "la page de « Votre tableau » ne s'ouvre pas");
      return { texte: serre(await texteDuPdf(p.pdf)), parties: p.parties.map((x) => x.partie) };
    };

    let vu = await montre(ctx);
    assert.deepEqual(vu.parties, [], "la forme Cause porte des cadres");
    await regler(ctx, FORME());
    vu = await montre(ctx);
    // Son devis lu n'a pas de case TVA : la forme la retire (`formeLue`).
    assert.deepEqual([...new Set(vu.parties)], ["cases", "lignes", "totaux"]);
    assert.match(vu.texte, /NETAPAYER/, "le brouillon ne se montre pas");
    assert.doesNotMatch(await apercu(), /NETAPAYER/, "le brouillon s'imprime avant « Valider »");

    await validerLesAllures(ctx);
    await regler(ctx, null);
    vu = await montre(ctx);
    assert.deepEqual(vu.parties, [], "la forme Cause en brouillon montre encore le tableau validé");
    assert.match(await apercu(), /NETAPAYER/, "la forme Cause s'imprime avant « Valider »");

    const autre = await monter("Autre papier");
    const sonClient = await creerClient(autre, { nom: "Morel", civilite: "mr", email: "m@exemple.fr" });
    const sonChantier = await creerChantier(autre, { nom: "Gazon", adresseChantier: "2 rue Haute", clientId: sonClient.id });
    await ajouterLignePrix(autre, sonChantier.id, "Tonte", "80.00");
    await getOuCreerDevisBrouillon(autre, sonChantier.id);
    const chezLui = await montre(autre);
    assert.deepEqual(chezLui.parties, []);
    assert.doesNotMatch(chezLui.texte, /NETAPAYER|Valois/);

    // Un long devis : ses totaux passent en page 2, que l'écran ne montre pas.
    // Il n'entoure que ce qui est sur la page qu'il voit.
    const long = await monter("Long papier");
    const roy = await creerClient(long, { nom: "Roy", civilite: "mr", email: "r@exemple.fr" });
    const c = await creerChantier(long, { nom: "Clôture", adresseChantier: "9 rue Basse", clientId: roy.id });
    for (let n = 1; n <= 60; n++) await ajouterLignePrix(long, c.id, `Poteau numéro ${n}`, "12.00");
    await getOuCreerDevisBrouillon(long, c.id);
    await regler(long, FORME());
    const sur1 = await montre(long);
    assert.ok(sur1.parties.includes("lignes"), sur1.parties.join(", "));
    assert.ok(!sur1.parties.includes("totaux"), "les totaux de la page 2 sont entourés sur la page 1");
  });

  await essai("une autre entreprise ne voit ni ne change sa forme, par les chemins de ses écrans", async () => {
    const a = await monter("A");
    const b = await monter("B");
    await regler(a, FORME());
    await validerLesAllures(a);
    assert.equal((await sesReglages(b, "devis")).forme, null);
    assert.equal((await sesAllures(b)).reglages.devis.forme, null);
    await regler(b, null);
    await validerLesAllures(b);
    assert.deepEqual(await docForme(a), FORME(), "valider chez B a touché la forme de A");
  });

  await essai("la base refuse une forme qui n'est pas un objet", async () => {
    const ctx = await monter("Refus");
    await assert.rejects(
      withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
        tx.update(entreprises).set({ docForme: [1, 2] }).where(eq(entreprises.id, ctx.entrepriseId))
      )
    );
  });

  // ─── La référence de l'article ────────────────────────────────────────
  async function fournisseur(ctx: Ctx) {
    await reglerMarge(ctx, "materiel", "1.30");
    const garnier = await creerSociete(ctx, "fournisseur", "Matériaux Garnier");
    await ajouterPrixAchat(ctx, garnier.id, { nom: "Sac de terreau", reference: "TER50", unite: "sac", prixHt: "8.90", tauxTva: null, source: "Tapé" });
    await ajouterPrixAchat(ctx, garnier.id, { nom: "Faïence murale", reference: " FAI2020 ", unite: "m²", prixHt: "32.00", tauxTva: null, source: "Tapé" });
    await ajouterPrixAchat(ctx, garnier.id, { nom: "Gravier", reference: null, unite: "t", prixHt: "40.00", tauxTva: null, source: "Tapé" });
  }

  await essai("un prix fournisseur choisi pose sa référence ; un prix retapé fait tomber la mention, pas la référence", async () => {
    const ctx = await monter("Choix");
    await fournisseur(ctx);
    const chantier = await creerChantier(ctx, { nom: "Salle de bain" });
    const ligne = await ajouterLignePrix(ctx, chantier.id, "Faïence", "0.00", { quantite: "8" });
    const choisie = await choisirUnPrix(ctx, ligne.id, "Faïence murale");
    assert.equal(choisie.reference, "FAI2020", "la référence n'est pas posée, ou pas nettoyée");
    assert.equal(choisie.prixUnitaire, "41.60", "le prix choisi n'est pas l'achat × sa marge");
    let l = await modifierLignePrix(ctx, ligne.id, { libelle: "Faïence murale blanche", prixUnitaire: "41.600" });
    assert.equal(l?.reference, "FAI2020", "une description retouchée a fait tomber la référence");
    // La référence nomme l'article, la mention dit d'où vient le prix (la revue du 28 décembre 2026).
    l = await modifierLignePrix(ctx, ligne.id, { prixUnitaire: "45" });
    assert.equal(l?.reference, "FAI2020", "un prix retapé a effacé la référence de l'article");
    assert.equal(l?.achatRetenu, null, "un prix retapé garde la mention d'un prix qui n'en vient plus");
    const gravier = await choisirUnPrix(ctx, ligne.id, "Gravier");
    assert.equal(gravier.reference, null, "un article sans référence en a reçu une");
    assert.ok(gravier.achatRetenu, "la mention n'est pas posée : rien n'a été vérifié");
  });

  // La référence (migration 0277) et le coût en franchise (migration 0276) se
  // rencontrent dans `prixDepuisAchat` ; la revue de la batterie commune du
  // 29 décembre 2026 n'en trouvait aucune épreuve hors de l'assujetti.
  await essai("en franchise, l'article choisi pose sa référence et dit ce qu'il paie TTC ; une TVA à donner le refuse, et la Réf. tapée reste", async () => {
    const ctx = await monter("Franchise");
    await mettreAJourEntreprise(ctx, { regimeTva: "franchise" });
    await reglerMarge(ctx, "materiel", "1.30");
    const garnier = await creerSociete(ctx, "fournisseur", "Matériaux Garnier");
    await ajouterPrixAchat(ctx, garnier.id, { nom: "Faïence murale", reference: "FAI2020", unite: "m²", prixHt: "32.00", tauxTva: "20.00", source: "Tapé" });
    await ajouterPrixAchat(ctx, garnier.id, { nom: "Sac de terreau", reference: "TER50", unite: "sac", prixHt: "8.90", tauxTva: null, source: "Tapé" });
    const chantier = await creerChantier(ctx, { nom: "Salle de bain" });
    const ligne = await ajouterLignePrix(ctx, chantier.id, "Faïence", "0.00", { quantite: "8" });
    const choisie = await choisirUnPrix(ctx, ligne.id, "Faïence murale");
    assert.equal(choisie.reference, "FAI2020", "en franchise, la référence de l'article n'est pas posée");
    assert.equal(choisie.prixUnitaire, "49.92", "en franchise, le prix part de ce qu'il paie : 38,40 € TTC × 1,30");
    assert.match(choisie.achatRetenu ?? "", /38,40\s€ TTC/, "la mention dit le hors taxes, pas ce qu'il paie");
    // Sa Réf. tapée sur une autre ligne : un article dont la TVA est à donner
    // ne la chiffre pas, et n'y touche à rien.
    const tapee = await ajouterLignePrix(ctx, chantier.id, "Terreau", "0.00", { quantite: "4" });
    await modifierLignePrix(ctx, tapee.id, { reference: "MA-REF" });
    const refus = await essayerUnPrix(ctx, tapee.id, "Sac de terreau");
    assert.equal(refus.ok, false, "un prix dont la TVA est à donner a chiffré la ligne");
    assert.match(refus.ok ? "" : refus.raison, /TVA/, "le refus ne dit pas que la TVA est à donner");
    const enBase = (await listerLignesPrix(ctx, chantier.id)).find((x) => x.id === tapee.id)!;
    assert.equal(enBase.reference, "MA-REF", "le refus a touché la référence tapée");
    assert.equal(enBase.achatRetenu, null, "le refus a posé une mention");
    assert.equal(Number(enBase.prixUnitaire), 0, "le refus a chiffré la ligne");
  });

  await essai("la référence descend au devis, à sa création comme à sa régénération", async () => {
    const ctx = await monter("Devis");
    await fournisseur(ctx);
    const client = await creerClient(ctx, { nom: "M. Faucher", telephone: "0600000000" });
    const chantier = await creerChantier(ctx, { nom: "Salle de bain", clientId: client.id });
    const ligne = await ajouterLignePrix(ctx, chantier.id, "Faïence", "0.00", { quantite: "8" });
    await ajouterLignePrix(ctx, chantier.id, "Pose", "300.00");
    await choisirUnPrix(ctx, ligne.id, "Faïence murale");
    const lignesDuDevis = async () => {
      const d = await getOuCreerDevisBrouillon(ctx, chantier.id);
      return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
        tx.select({ libelle: lignesDevis.libelle, reference: lignesDevis.reference }).from(lignesDevis).where(eq(lignesDevis.devisId, d.id))
      );
    };
    let lues = await lignesDuDevis();
    assert.deepEqual(lues.map((x) => x.reference).sort(), ["FAI2020", null].sort());
    await modifierLignePrix(ctx, ligne.id, { reference: "FAI2021" });
    lues = await lignesDuDevis();
    assert.deepEqual(lues.map((x) => x.reference).sort(), ["FAI2021", null].sort(), "la régénération a gardé l'ancienne référence");
  });

  await essai("la proposition dictée et l'ajout dicté posent la référence du prix qui les chiffre", async () => {
    const ctx = await monter("Dictée");
    await fournisseur(ctx);
    const c = await creerChantier(ctx, { nom: "Jardin" });
    await ajouterMateriel(ctx, c.id, "3 sacs de terreau");
    const r = await appliquerPropositionPrix(ctx, c.id);
    assert.equal(r.succes, true, JSON.stringify(r));
    const l = (await listerLignesPrix(ctx, c.id)).find((x) => x.libelle === "3 sacs de terreau");
    assert.ok(l, "la ligne n'est pas écrite : rien n'a été vérifié");
    assert.equal(l.reference, "TER50");
    const juste = await achatQuiChiffreLAjout(ctx, { libelle: "2 sacs de terreau", quantite: "2", unite: "sac", prixUnitaire: "11.57" });
    assert.equal(juste.reference, "TER50");
    const autrePrix = await achatQuiChiffreLAjout(ctx, { libelle: "2 sacs de terreau", quantite: "2", unite: "sac", prixUnitaire: "12.00" });
    assert.deepEqual(autrePrix, { achatRetenu: null, reference: null }, "un prix qui n'est pas celui du fournisseur garde sa référence");
  });

  await essai("liée en forfait puis déliée, la ligne garde sa référence", async () => {
    const ctx = await monter("Forfait");
    await fournisseur(ctx);
    const c = await creerChantier(ctx, { nom: "Terrasse" });
    const terreau = await ajouterLignePrix(ctx, c.id, "Terreau", "0.00", { quantite: "4" });
    const pose = await ajouterLignePrix(ctx, c.id, "Pose", "200.00");
    await choisirUnPrix(ctx, terreau.id, "Sac de terreau");
    const lie = await lierEnForfait(ctx, c.id, [terreau.id, pose.id], "20.00");
    assert.ok(lie.ok, JSON.stringify(lie));
    const forfait = (await listerLignesPrix(ctx, c.id))[0];
    const delie = await delierLeForfait(ctx, c.id, forfait.id);
    assert.ok(delie.ok, JSON.stringify(delie));
    const rendue = (await listerLignesPrix(ctx, c.id)).find((x) => x.libelle === "Terreau");
    assert.equal(rendue?.reference, "TER50");
  });

  console.log(`\n${echecs === 0 ? "✅" : "❌"} ${echecs} échec(s).`);
  await fermerLimiteur();
  await pool.end();
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
