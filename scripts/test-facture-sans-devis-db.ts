import assert from "node:assert/strict";
import { asc, eq } from "drizzle-orm";
import { pool } from "../src/server/db/client";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as clientsRepo from "../src/server/repositories/clients";
import * as devisRepo from "../src/server/repositories/devis";
import * as prixRepo from "../src/server/repositories/lignes-prix";
import {
  ajouterLigneDeFacture,
  chantierDuClientAFacturer,
  creerFactureSansDevis,
  emettreFacture,
  FactureDirecteImpossibleError,
  genererPdfFacturePourApercu,
  getFacturePourChantier,
  majLigneDeFacture,
  reprendreLeDevisSurLaFacture,
  releveTvaCollectee,
  retirerLignesDeFacture,
  terminerChantier,
} from "../src/server/repositories/factures";
import { reglerExigibilite, soldera } from "../src/server/repositories/paiements-facture";
import { enregistrerContrat } from "../src/server/repositories/contrats-entretien";
import { withEntreprise } from "../src/server/db/with-entreprise";
import { chantiers, lignesFacture } from "../src/server/db/schema";
import { nettoyerBase } from "./_test-db";
import { texteDuPdf } from "./_lecteur-pdf-protege";
import { TITRE_TRAVAUX_SUPPLEMENTAIRES } from "../src/lib/reduction-devis";

// ═══════════════════════════════════════════════════════════════════════════
// FACTURER SANS PASSER PAR LA CASE DEVIS — sa demande du 10 septembre 2026
// ═══════════════════════════════════════════════════════════════════════════
//
// *« Il faut que l'on puisse facturer sans avoir besoin de passer par la case
// devis. »* Un dépannage fait dans la journée, réglé sur place.
//
// **POURQUOI UNE SUITE BASE, ET NON UNE SUITE NAVIGATEUR.** Ce qui se joue ici
// est un invariant d'ÉCRITURE : `factures.devis_id` vient de perdre son NOT
// NULL (migration 0086), et le WHERE qui protège les lignes du devis vient de
// s'ouvrir sur un cas. Les suites navigateur démarrent leur serveur sous un
// rôle qui traverse la RLS ; elles ne peuvent pas, par construction, éprouver
// ce qu'une écriture a le droit de toucher (`CLAUDE.md` §5). Tout ce qui suit
// tourne sous `atlas_app`, comme chez lui.
//
// **LE CONTRÔLE QUI COMPTE LE PLUS EST LE DERNIER GROUPE** — « ce qui n'a pas
// bougé ». Élargir une garde est le geste le plus facile à faire déborder : si
// l'ouverture accordée aux factures directes atteignait les factures nées d'un
// devis, le prix que le client a ACCEPTÉ redeviendrait réécrivable. Personne ne
// s'en apercevrait avant qu'un client compare son devis à sa facture — et ce
// jour-là, c'est le patron qui n'a rien à répondre.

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
    { nom: "Dépannage express" },
    { email: `sansdevis-${suffixe}-${Date.now()}@t.test` }
  );
  return { utilisateurId, entrepriseId: entreprise.id };
}

/**
 * LE CHEMIN DU PATRON, et non celui de la fonction qu'on vient d'écrire.
 *
 * Il tape le nom de son client sur la fiche, puis « Faire la facture ». Côté
 * serveur, cela fait exactement ces deux gestes-ci : un client et un chantier
 * naissent (`creerChantierAction`), puis la facture est posée. Court-circuiter
 * le premier éprouverait une porte que lui n'emprunte jamais (`CLAUDE.md`
 * §5 quater).
 */
async function commeSurLaFiche(ctx: Ctx, nom = "M. Julien") {
  const client = await clientsRepo.creerClient(ctx, { nom, telephone: "0614228730" });
  const chantier = await chantiersRepo.creerChantier(ctx, {
    nom: `Chez ${nom}`,
    adresseChantier: "12 rue des Lilas, Saint-Marc",
    clientId: client.id,
  });
  return { client, chantier };
}

/** Un chantier ORDINAIRE : devis écrit, devis parti, facture en brouillon. */
async function avecDevis(ctx: Ctx, prix = "1000.00") {
  const client = await clientsRepo.creerClient(ctx, { nom: "Mme Larousse" });
  const chantier = await chantiersRepo.creerChantier(ctx, {
    nom: "Chez Mme Larousse",
    clientId: client.id,
  });
  await prixRepo.ajouterLignePrix(ctx, chantier.id, "Élagage de deux tilleuls", prix);
  const brouillon = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
  await devisRepo.envoyerDevis(ctx, brouillon.id);
  return { chantier, facture: await terminerChantier(ctx, chantier.id) };
}

/**
 * Les lignes d'une facture, LUES DANS LE CONTEXTE DE SON ENTREPRISE.
 *
 * Une requête hors `withEntreprise` ne rend rien, *silencieusement* — une suite
 * écrite ainsi annonce « aucune ligne » sur du code juste.
 */
async function lignesDe(ctx: Ctx, factureId: string) {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
    tx
      .select({
        id: lignesFacture.id,
        libelle: lignesFacture.libelle,
        montant: lignesFacture.montant,
        taux: lignesFacture.tauxTva,
        supplement: lignesFacture.supplement,
      })
      .from(lignesFacture)
      .where(eq(lignesFacture.factureId, factureId))
      .orderBy(asc(lignesFacture.ordre))
  );
}

async function main() {
  await nettoyerBase();
  const ctx = await contexte("principal");

  // ── CE QU'ELLE EST À SA NAISSANCE ────────────────────────────────────────

  await test("elle naît SANS devis, et sans aucune ligne", async () => {
    const { chantier } = await commeSurLaFiche(ctx);
    const facture = await creerFactureSansDevis(ctx, chantier.id);

    assert.equal(facture.devisId, null, "une facture directe s'est trouvé un devis");
    assert.ok(facture.numeroCommercial, "elle part sans numéro de facture");
    // **L'état de départ se MESURE**, sinon les contrôles suivants sont verts
    // sans rien prouver (`CLAUDE.md` §5, « un contrôle qui mesure zéro »).
    const lignes = await lignesDe(ctx, facture.id);
    assert.equal(lignes.length, 0, "elle arrive préremplie : personne n'a demandé ces lignes");
  });

  await test("elle recopie le client de sa fiche, et le FIGE", async () => {
    const { client, chantier } = await commeSurLaFiche(ctx, "Mme Berger");
    const facture = await creerFactureSansDevis(ctx, chantier.id);
    assert.equal(facture.clientNom, "Mme Berger");
    assert.equal(facture.adresseChantier, "12 rue des Lilas, Saint-Marc");

    // Corriger la fiche NE réécrit pas une pièce comptable (migration 0038).
    await clientsRepo.mettreAJourClient(ctx, client.id, { nom: "Mme Berger-Dupont" });
    const relue = await getFacturePourChantier(ctx, chantier.id);
    assert.equal(relue?.facture.clientNom, "Mme Berger", "la facture a suivi la fiche du client");
  });

  await test("le chantier part DIRECTEMENT dans les terminés", async () => {
    // Sa décision, portée sur la planche : « le chantier créé part directement
    // dans Terminés ». Sans cela, il resterait à l'accueil comme un travail en
    // cours alors qu'il est fait, payé, et facturé.
    const { chantier } = await commeSurLaFiche(ctx, "M. Roche");
    await creerFactureSansDevis(ctx, chantier.id);
    const [relu] = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
      tx.select({ termineAt: chantiers.termineAt }).from(chantiers).where(eq(chantiers.id, chantier.id))
    );
    assert.ok(relu.termineAt, "le chantier d'une facture directe est resté en cours");
  });

  // ── CE QU'IL PEUT Y ÉCRIRE ───────────────────────────────────────────────

  await test("il saisit ses lignes, et ce ne sont PAS des suppléments", async () => {
    const { chantier } = await commeSurLaFiche(ctx, "M. Pons");
    const facture = await creerFactureSansDevis(ctx, chantier.id);

    const r = await ajouterLigneDeFacture(ctx, facture.id, "10.00");
    assert.ok(r.ok, `la ligne est refusée : ${r.ok ? "" : r.raison}`);

    // **Le point qui décide de ce que le CLIENT lit.** Marquée « supplément »,
    // la ligne s'imprimerait sous le titre « TRAVAUX SUPPLÉMENTAIRES » — au
    // -dessus de la seule chose qu'on lui facture. Supplémentaire à quoi ?
    assert.equal(r.ligne.supplement, false, "une ligne de facture directe se déclare supplément");

    const maj = await majLigneDeFacture(ctx, facture.id, r.ligne.id, {
      libelle: "Dépannage arrosage — remplacement électrovanne",
      quantite: "1",
      prixUnitaire: "145.00",
    });
    assert.ok(maj.ok, `la correction est refusée : ${maj.ok ? "" : maj.raison}`);
    assert.equal(maj.montant, "145.00");
  });

  await test("il retire une ligne qu'il vient de saisir", async () => {
    const { chantier } = await commeSurLaFiche(ctx, "M. Aubert");
    const facture = await creerFactureSansDevis(ctx, chantier.id);
    const r = await ajouterLigneDeFacture(ctx, facture.id);
    assert.ok(r.ok);

    const retrait = await retirerLignesDeFacture(ctx, facture.id, r.ligne.id);
    assert.ok(retrait.ok, `le retrait est refusé : ${retrait.ok ? "" : retrait.raison}`);
    assert.equal(retrait.retirees, 1, "le retrait n'a touché aucune ligne");
    assert.equal((await lignesDe(ctx, facture.id)).length, 0);
  });

  await test("chaque ligne porte SA TVA, et la facture s'émet dessus", async () => {
    const { chantier } = await commeSurLaFiche(ctx, "Mme Chaix");
    const facture = await creerFactureSansDevis(ctx, chantier.id);

    const a = await ajouterLigneDeFacture(ctx, facture.id, "10.00");
    const b = await ajouterLigneDeFacture(ctx, facture.id, "20.00");
    assert.ok(a.ok && b.ok);
    await majLigneDeFacture(ctx, facture.id, a.ligne.id, {
      libelle: "Main-d'œuvre",
      quantite: "1",
      prixUnitaire: "100.00",
    });
    await majLigneDeFacture(ctx, facture.id, b.ligne.id, {
      libelle: "Électrovanne 9 V",
      quantite: "1",
      prixUnitaire: "50.00",
    });

    const emise = await emettreFacture(ctx, facture.id);
    // 100 à 10 % = 10 · 50 à 20 % = 10 → 20 de TVA, 170 TTC. Recomposable à la
    // main : c'est ce qu'il défend devant son client.
    assert.equal(emise.totalHt, "150.00");
    assert.equal(emise.totalTva, "20.00");
    assert.equal(emise.totalTtc, "170.00");
  });

  // **Sa demande du 29 septembre 2026, après la case vide de son planning :**
  // *« fais la même correction »* sur la facture. « + Ajouter une ligne » et
  // « Ajouter une TVA » écrivent la ligne dès l'appui ; laissée vide, elle
  // s'imprimait pour toujours sur la facture émise, et revenait comme un choix
  // blanc dans l'avoir. Elle s'en va à l'émission, et seulement elle.
  await test("une ligne laissée vide ne part pas sur la facture émise", async () => {
    const { chantier } = await commeSurLaFiche(ctx, "M. Vide");
    const facture = await creerFactureSansDevis(ctx, chantier.id);
    const pleine = await ajouterLigneDeFacture(ctx, facture.id);
    assert.ok(pleine.ok);
    await majLigneDeFacture(ctx, facture.id, pleine.ligne.id, { libelle: "Taille", quantite: "1", prixUnitaire: "80.00" });
    const vide = await ajouterLigneDeFacture(ctx, facture.id);
    const tvaVide = await ajouterLigneDeFacture(ctx, facture.id, "10.00");
    const sansLibelle = await ajouterLigneDeFacture(ctx, facture.id);
    assert.ok(vide.ok && tvaVide.ok && sansLibelle.ok);
    await majLigneDeFacture(ctx, facture.id, sansLibelle.ligne.id, { libelle: " ", quantite: "1", prixUnitaire: "20.00" });

    const emise = await emettreFacture(ctx, facture.id);
    assert.equal(emise.totalHt, "100.00");
    const restent = await lignesDe(ctx, facture.id);
    assert.deepEqual(
      restent.map((l) => [l.libelle.trim(), l.montant]),
      [["Taille", "80.00"], ["", "20.00"]],
      "la facture émise porte encore sa ligne vide"
    );
  });

  await test("son PDF ne cite AUCUN devis, et ne parle pas de suppléments", async () => {
    const { chantier } = await commeSurLaFiche(ctx, "M. Vidal");
    const facture = await creerFactureSansDevis(ctx, chantier.id);
    const l = await ajouterLigneDeFacture(ctx, facture.id);
    assert.ok(l.ok);
    await majLigneDeFacture(ctx, facture.id, l.ligne.id, {
      libelle: "Remplacement d'un programmateur",
      quantite: "1",
      prixUnitaire: "210.00",
    });

    const texte = await texteDuPdf(await genererPdfFacturePourApercu(ctx, facture.id));
    assert.match(texte, /Remplacement d'un programmateur|Remplacement d’un programmateur/);
    // Le papier écrit « Établie à partir du devis n° … » quand il y en a un. Ici
    // il n'y en a pas : citer un devis absent enverrait le client en chercher un.
    assert.doesNotMatch(texte, /partir du devis/i, "le PDF cite un devis qui n'existe pas");
    assert.ok(
      !texte.includes(TITRE_TRAVAUX_SUPPLEMENTAIRES),
      "le PDF titre « travaux supplémentaires » sur la seule chose qu'on facture"
    );
  });

  // ── ELLE ENTRE DANS LA TVA COMME LES AUTRES — sa règle du 11 septembre ───
  //
  // *« Il faut garder le schéma qui existe déjà pour les factures normales : on
  // envoie, et ensuite elle arrive dans la TVA comme une facture normale — soit
  // quand le client paie, soit quand la facture est émise, selon ce que
  // l'utilisateur a choisi. »*
  //
  // Rien n'a été codé pour cela, et c'est le point : une facture directe passe
  // par `emettreFacture` comme toute facture, et le relevé la lit par le même
  // régime. Ce contrôle existe pour que cela reste vrai — le jour où quelqu'un
  // donnerait aux factures directes un chemin à part, c'est ici qu'on l'apprend.

  async function factureDirecteEmise(ctx: Ctx, nom: string, prix: string) {
    const { chantier } = await commeSurLaFiche(ctx, nom);
    const facture = await creerFactureSansDevis(ctx, chantier.id);
    const l = await ajouterLigneDeFacture(ctx, facture.id, "20.00");
    assert.ok(l.ok);
    await majLigneDeFacture(ctx, facture.id, l.ligne.id, { libelle: "Dépannage", quantite: "1", prixUnitaire: prix });
    return emettreFacture(ctx, facture.id);
  }

  await test("aux DÉBITS, une facture directe émise est au relevé le jour même", async () => {
    const ctx2 = await contexte("debits");
    await reglerExigibilite(ctx2, "debits");
    const emise = await factureDirecteEmise(ctx2, "M. Roux", "100.00");

    const releve = await releveTvaCollectee(ctx2, emise.dateEmission, emise.dateEmission);
    assert.equal(releve.regime, "debits");
    const ligne = releve.lignes.find((x) => x.numeroCommercial === emise.numeroCommercial);
    assert.ok(ligne, "la facture directe émise n'est pas au relevé alors que le régime est aux débits");
    assert.equal(ligne.totalTva, "20.00");
    assert.equal(releve.enAttente.nombre, 0, "aux débits, rien n'attend");
  });

  await test("aux ENCAISSEMENTS, elle attend « Payée », puis entre au relevé", async () => {
    const ctx2 = await contexte("encaissements");
    await reglerExigibilite(ctx2, "encaissements");
    const emise = await factureDirecteEmise(ctx2, "Mme Faure", "100.00");

    const avant = await releveTvaCollectee(ctx2, emise.dateEmission, emise.dateEmission);
    assert.equal(avant.regime, "encaissements");
    assert.ok(
      !avant.lignes.some((x) => x.numeroCommercial === emise.numeroCommercial),
      "aux encaissements, une facture pas encore payée est déjà au relevé"
    );
    assert.equal(avant.enAttente.nombre, 1, "la facture directe n'est pas dans « en attente de paiement »");

    // Son geste du 14 août : « je clique sur Payée, et boum, elle va dans le relevé ».
    const r = await soldera(ctx2, emise.id, emise.dateEmission, "virement");
    assert.ok(r.ok, `« Payée » refusé : ${r.ok ? "" : r.raison}`);

    const apres = await releveTvaCollectee(ctx2, emise.dateEmission, emise.dateEmission);
    const ligne = apres.lignes.find((x) => x.numeroCommercial === emise.numeroCommercial);
    assert.ok(ligne, "payée, la facture directe n'est toujours pas au relevé");
    assert.equal(ligne.totalTva, "20.00");
    assert.equal(apres.enAttente.nombre, 0);
  });

  // ── CE QU'ELLE REFUSE, ET LE GESTE QUE CHAQUE REFUS DÉSIGNE ──────────────

  async function refus(fn: () => Promise<unknown>): Promise<string> {
    try {
      await fn();
      return "AUCUN REFUS";
    } catch (err) {
      if (err instanceof FactureDirecteImpossibleError) return err.motif;
      throw err;
    }
  }

  await test("un chantier QUI A un devis est refusé — il se facture par sa fin", async () => {
    // Sa décision, portée sur la planche : « on ne touche pas aux chantiers
    // existants ». Le laisser passer facturerait à côté du prix que le client a
    // accepté, sans que rien ne le dise.
    //
    // **LE DEVIS EST ENVOYÉ, MAIS LA FIN DE CHANTIER N'EST PAS DÉCLARÉE — et
    // ce détail EST le contrôle.** La première version passait par `avecDevis`,
    // qui va jusqu'à `terminerChantier` : celui-ci pose déjà la facture, si
    // bien que le refus rendu était `deja_facture`, qui vient en premier. La
    // suite était donc verte sur un refus qui n'était pas celui qu'elle
    // prétendait éprouver, et `chantier_avec_devis` n'était jamais atteint.
    const client = await clientsRepo.creerClient(ctx, { nom: "M. Delorme" });
    const chantier = await chantiersRepo.creerChantier(ctx, {
      nom: "Chez M. Delorme",
      clientId: client.id,
    });
    await prixRepo.ajouterLignePrix(ctx, chantier.id, "Taille d'une haie", "450.00");
    const brouillon = await devisRepo.getOuCreerDevisBrouillon(ctx, chantier.id);
    await devisRepo.envoyerDevis(ctx, brouillon.id);

    assert.equal(await refus(() => creerFactureSansDevis(ctx, chantier.id)), "chantier_avec_devis");
  });

  await test("un chantier déjà facturé est refusé", async () => {
    const { chantier } = await commeSurLaFiche(ctx, "M. Ferrand");
    await creerFactureSansDevis(ctx, chantier.id);
    assert.equal(await refus(() => creerFactureSansDevis(ctx, chantier.id)), "deja_facture");
  });

  await test("le chantier du voisin n'est pas « refusé » : il n'existe pas", async () => {
    const voisin = await contexte("voisin");
    const { chantier } = await commeSurLaFiche(voisin, "Mme Ailleurs");
    assert.equal(await refus(() => creerFactureSansDevis(ctx, chantier.id)), "chantier_absent");
  });

  await test("« Reprendre le devis » est refusé, et n'efface RIEN", async () => {
    // **Le refus qui vaut le plus cher.** La reprise commence par effacer les
    // lignes non-supplément pour recopier le devis : sur une facture directe,
    // c'est TOUTE la facture. Sans ce refus, un devis écrit après coup sur le
    // même chantier lui ferait perdre sa saisie d'un seul appui.
    const { chantier } = await commeSurLaFiche(ctx, "M. Sabatier");
    const facture = await creerFactureSansDevis(ctx, chantier.id);
    const l = await ajouterLigneDeFacture(ctx, facture.id);
    assert.ok(l.ok);
    await majLigneDeFacture(ctx, facture.id, l.ligne.id, {
      libelle: "Purge du réseau",
      quantite: "1",
      prixUnitaire: "80.00",
    });

    const r = await reprendreLeDevisSurLaFacture(ctx, facture.id);
    assert.equal(r.ok, false, "la reprise a été acceptée sur une facture sans devis");
    assert.match(r.ok ? "" : r.raison, /sans devis/);

    const apres = await lignesDe(ctx, facture.id);
    assert.equal(apres.length, 1, "la reprise refusée a quand même emporté la saisie");
    assert.equal(apres[0].libelle, "Purge du réseau");
  });

  await test("arrêtée, elle ne se réécrit plus", async () => {
    const { chantier } = await commeSurLaFiche(ctx, "Mme Nogaret");
    const facture = await creerFactureSansDevis(ctx, chantier.id);
    const l = await ajouterLigneDeFacture(ctx, facture.id);
    assert.ok(l.ok);
    await majLigneDeFacture(ctx, facture.id, l.ligne.id, {
      libelle: "Pose d'un regard",
      quantite: "1",
      prixUnitaire: "90.00",
    });
    await emettreFacture(ctx, facture.id);

    const ajout = await ajouterLigneDeFacture(ctx, facture.id);
    assert.equal(ajout.ok, false, "on ajoute une ligne à une facture partie chez le client");
    assert.match(ajout.ok ? "" : ajout.raison, /arrêtée/);

    const retrait = await retirerLignesDeFacture(ctx, facture.id, l.ligne.id);
    assert.equal(retrait.ok, false, "on retire une ligne d'une facture inscrite au relevé de TVA");
  });

  // ── CE QUI N'A PAS BOUGÉ : UNE FACTURE NÉE D'UN DEVIS GARDE SES DEUX BLOCS ─
  //
  // Depuis sa demande du 17 décembre 2026, toute ligne d'une facture en
  // brouillon se corrige et se retire (`test-travaux-supplementaires-db.ts`).
  // Ce que l'élargissement aux factures sans devis ne doit toujours pas
  // emporter : sur une facture née d'un devis, un ajout reste un travail en
  // plus, et son retrait laisse le devis en place.

  await test("RÉGRESSION — un ajout sur une facture née d'un devis reste « en plus », et part seul", async () => {
    const { facture } = await avecDevis(ctx, "800.00");
    const sup = await ajouterLigneDeFacture(ctx, facture.id);
    assert.ok(sup.ok);
    assert.equal(sup.ligne.supplement, true, "un ajout sur une facture avec devis n'est plus un supplément");

    const r = await retirerLignesDeFacture(ctx, facture.id, sup.ligne.id);
    assert.ok(r.ok);
    assert.equal(r.retirees, 1, "le retrait n'a pas emporté le supplément");

    const restantes = await lignesDe(ctx, facture.id);
    assert.equal(restantes.length, 1, "la ligne du devis a disparu avec le supplément");
    assert.equal(restantes[0].supplement, false);
  });

  // ── UN CLIENT DONT LE DEVIS ATTEND — 3 octobre 2026 ─────────────────────
  //
  // *« J'ai voulu créer une facture avant la date de fin de chantier, sauf
  // qu'il ne reprend pas le devis du client. »* La fiche reconnaissait le
  // client, puis posait une facture VIDE sur un chantier neuf. C'est la
  // question qu'elle pose désormais avant de créer quoi que ce soit.

  /** Un client, un chantier PRÉVU (fin à venir), son devis envoyé. */
  async function devisQuiAttend(c: Ctx, adresse = "12 Rue Lecourbe 75015 Paris") {
    const client = await clientsRepo.creerClient(c, { nom: "M. Lala", telephone: "0631466585" });
    const chantier = await chantiersRepo.creerChantier(c, {
      nom: "Chez M. Lala",
      adresseChantier: adresse,
      clientId: client.id,
    });
    await prixRepo.ajouterLignePrix(c, chantier.id, "Taille de haie", "640.00");
    const brouillon = await devisRepo.getOuCreerDevisBrouillon(c, chantier.id);
    await devisRepo.envoyerDevis(c, brouillon.id);
    return { client, chantier };
  }

  await test("RÉGRESSION — « Faire la facture » trouve le devis envoyé du client reconnu", async () => {
    const c = await contexte("attend");
    const { client, chantier } = await devisQuiAttend(c);
    const choix = await chantierDuClientAFacturer(c, client.id, "12 Rue Lecourbe 75015 Paris");
    assert.deepEqual(choix, { type: "un", chantierId: chantier.id }, "le devis du client n'est pas repris");

    // Le geste qui suit : la facture de CE chantier, lignes du devis comprises.
    const facture = await terminerChantier(c, chantier.id);
    assert.ok(facture.devisId, "la facture n'est pas née du devis");
    const lignes = await lignesDe(c, facture.id);
    assert.deepEqual(lignes.map((l) => l.libelle), ["Taille de haie"]);
  });

  await test("un devis en BROUILLON ne détourne pas la facture directe", async () => {
    const c = await contexte("brouillon");
    const client = await clientsRepo.creerClient(c, { nom: "Mme Brouillon" });
    const chantier = await chantiersRepo.creerChantier(c, { nom: "Chez elle", clientId: client.id });
    await prixRepo.ajouterLignePrix(c, chantier.id, "Tonte", "90.00");
    await devisRepo.getOuCreerDevisBrouillon(c, chantier.id);
    assert.deepEqual(await chantierDuClientAFacturer(c, client.id, ""), { type: "aucun" });
  });

  await test("une facture ÉMISE ferme le chantier : le dépannage suivant reste direct", async () => {
    const c = await contexte("emise");
    const { client, chantier } = await devisQuiAttend(c);
    const facture = await terminerChantier(c, chantier.id);
    await emettreFacture(c, facture.id);
    assert.deepEqual(await chantierDuClientAFacturer(c, client.id, ""), { type: "aucun" });
  });

  await test("deux devis qui attendent : l'adresse départage, sinon on ne choisit pas", async () => {
    const c = await contexte("deux");
    const { client } = await devisQuiAttend(c, "12 Rue Lecourbe 75015 Paris");
    const second = await chantiersRepo.creerChantier(c, {
      nom: "Résidence",
      adresseChantier: "3 avenue Foch, Paris",
      clientId: client.id,
    });
    await prixRepo.ajouterLignePrix(c, second.id, "Élagage", "300.00");
    await devisRepo.envoyerDevis(c, (await devisRepo.getOuCreerDevisBrouillon(c, second.id)).id);

    assert.deepEqual(await chantierDuClientAFacturer(c, client.id, "3 Avenue Foch,  Paris"), {
      type: "un",
      chantierId: second.id,
    });
    assert.deepEqual(await chantierDuClientAFacturer(c, client.id, "ailleurs"), { type: "plusieurs" });
  });

  await test("RÉGRESSION — sans devis, « Créer une facture » retombe sur la facture qui attend en brouillon", async () => {
    // Sa demande du 27 décembre 2026 : « en rentrant le nom de mon client dont
    // le chantier n'est pas fini, il faudrait que je puisse retomber sur la
    // facture ». Sans devis, la fiche ouvrait un second chantier et une
    // seconde facture vide.
    const c = await contexte("retombe");
    const client = await clientsRepo.creerClient(c, { nom: "Mme Retombe" });
    const chantier = await chantiersRepo.creerChantier(c, { nom: "Chez elle", adresseChantier: "8 rue Haute", clientId: client.id });
    const attend = await creerFactureSansDevis(c, chantier.id);
    assert.deepEqual(await chantierDuClientAFacturer(c, client.id, ""), { type: "un", chantierId: chantier.id });
    // Le geste qui suit rend la MÊME facture, rien de neuf.
    assert.equal((await terminerChantier(c, chantier.id)).id, attend.id);
    // Partie, elle ne se rouvre plus : le dépannage suivant redevient direct.
    const ligne = await ajouterLigneDeFacture(c, attend.id, "10.00");
    assert.ok(ligne.ok);
    await majLigneDeFacture(c, attend.id, ligne.ligne.id, { libelle: "Taille", quantite: "1", prixUnitaire: "300.00" });
    const emise = await emettreFacture(c, attend.id);
    assert.equal(emise.statut, "emise", "la facture ne part pas : le cas ne prouverait rien");
    assert.deepEqual(await chantierDuClientAFacturer(c, client.id, ""), { type: "aucun" });
  });

  await test("RÉGRESSION — le brouillon d'un passage de contrat ne détourne pas « Créer une facture »", async () => {
    // Trouvé par la revue du 28 décembre 2026 : la facture d'un passage naît
    // en brouillon. Comptée comme « celle qui attend », elle ouvrait le passage
    // d'avril à la place du dépannage du jour, ou refusait « plusieurs
    // chantiers » dès deux passages.
    const c = await contexte("contrat");
    const client = await clientsRepo.creerClient(c, { nom: "Mme Contrat", adresse: "4 chemin Vert" });
    const r = await enregistrerContrat(c, {
      id: null,
      clientId: client.id,
      saisi: {
        prestations: [{ libelle: "Tonte", famille: "Pelouse", mois: [4, 5], foisParMois: 1, prixPassageHt: "45" }],
        debut: "2027-04-01",
        dureeMois: 2,
        reconduit: false,
        facturation: "passage",
        avecCompteRendu: false,
      },
    });
    assert.ok(r.ok, "le contrat ne s'enregistre pas : le cas ne prouverait rien");
    if (!r.ok) return;
    for (const passage of ["2027-04-10", "2027-05-10"]) {
      const p = await chantiersRepo.creerChantier(c, { nom: `Tonte ${passage}`, adresseChantier: "4 chemin Vert", clientId: client.id });
      await withEntreprise(c.utilisateurId, c.entrepriseId, (tx) =>
        tx.update(chantiers).set({ contratEntretienId: r.contrat.id, contratPassage: passage }).where(eq(chantiers.id, p.id))
      );
      assert.equal((await terminerChantier(c, p.id)).statut, "brouillon");
    }
    assert.deepEqual(await chantierDuClientAFacturer(c, client.id, "4 chemin Vert"), { type: "aucun" });
  });

  await test("le client d'une AUTRE entreprise ne se lit pas", async () => {
    const a = await contexte("isolA");
    const b = await contexte("isolB");
    const { client } = await devisQuiAttend(a);
    assert.deepEqual(await chantierDuClientAFacturer(b, client.id, ""), { type: "aucun" });
  });
}

main()
  .catch((e) => {
    console.error(e);
    failed++;
  })
  .finally(async () => {
    await pool.end();
    console.log(
      `\n${failed === 0 ? "✅" : "❌"} Facture sans devis — ${passed} réussi(s), ${failed} échec(s).`
    );
    process.exit(failed === 0 ? 0 : 1);
  });
