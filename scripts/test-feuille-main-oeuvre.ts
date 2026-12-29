/**
 * La feuille « Main d'œuvre » du devis — ses règles, sans base ni écran.
 * Planche : `appli/soignee/chantier.html?ecran=devis`, choisie le 1er novembre
 * 2026. Ce que la suite tient : son équipe s'écrit comme la préparation du
 * devis l'écrit (des jours d'homme au prix du jour), un partenaire prend son
 * prix multiplié par la marge que l'appli applique déjà, et rien ne s'invente :
 * sans tarif ou sans marge, la ligne arrive à chiffrer.
 */
import assert from "node:assert/strict";
import {
  DUREES_MAIN_OEUVRE,
  ligneDeSonEquipe,
  mainDoeuvreAdditionnee,
  morceauDeSaLigne,
  avecLaMarge,
  ligneDeSonPartenaire,
  mainOeuvreDUnPartenaire,
  montantDeLaMainOeuvre,
  partenaireALEcran,
  partsAppliquees,
  prixDesPartenaires,
  prixEnMots,
  quantiteDuPartenaire,
  lireLaQuantiteTapee,
  quantiteTapee,
  rangDeLaDuree,
  seCompteEnHommes,
} from "../src/lib/feuille-main-oeuvre";
import { ecrireChoix, lireChoix, questionDeLaMainOeuvre } from "../src/lib/main-oeuvre-dictee";
import { coutDAchat, type PrixAchatCandidat } from "../src/lib/prix-achat";
import { uniteAdmise } from "../src/lib/unite-de-ligne";
import { mainDoeuvreApresUnAjout, mainDoeuvreDesLignes } from "../src/lib/main-doeuvre-devis";

let echecs = 0;
function cas(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

// Son coût se calcule par la règle (`coutDAchat`), jamais écrit à la main :
// un prix changé dans un cas garderait sinon le coût d'un autre.
const candidat = (c: Partial<Omit<PrixAchatCandidat, "cout">>, regime: "assujettie" | "franchise" = "assujettie"): PrixAchatCandidat => {
  const sans = {
    id: "p1",
    nom: "Pose de faïence",
    reference: null,
    unite: "journée",
    prixHt: "380",
    tauxTva: "20.00",
    releveLe: "12/10/2026",
    societeNom: "Carrelage Morin",
    rubrique: "partenaire" as const,
    margePropre: null,
    ...c,
  };
  return { ...sans, cout: coutDAchat(sans, regime) };
};

console.log("La feuille de la main d'œuvre");

// Par demi-journée depuis le 9 décembre 2026 (sa demande : « 1,5 journée ou
// 2,5 journée »), et avec les mots de la molette du chantier.
cas("le compteur avance par demi-journée", () => {
  assert.equal(DUREES_MAIN_OEUVRE[0].jours, 0.5);
  assert.equal(DUREES_MAIN_OEUVRE[1].libelle, "1 journée");
  assert.equal(DUREES_MAIN_OEUVRE[2].jours, 1.5);
  assert.equal(DUREES_MAIN_OEUVRE[2].libelle, "1 journée ½");
  assert.equal(DUREES_MAIN_OEUVRE[3].libelle, "2 jours");
  assert.equal(DUREES_MAIN_OEUVRE[4].jours, 2.5);
});

cas("une journée et demie dictée tombe sur son cran, sans arrondi", () => {
  assert.equal(DUREES_MAIN_OEUVRE[rangDeLaDuree(1.5)].jours, 1.5);
  const l = ligneDeSonEquipe(2, 1.5, "280");
  assert.equal(l.quantite, "3");
});

cas("la durée dictée trouve son cran, et sans dictée c'est une journée", () => {
  assert.equal(DUREES_MAIN_OEUVRE[rangDeLaDuree(2)].jours, 2);
  assert.equal(DUREES_MAIN_OEUVRE[rangDeLaDuree(0.5)].jours, 0.5);
  assert.equal(DUREES_MAIN_OEUVRE[rangDeLaDuree(null)].jours, 1);
  assert.equal(DUREES_MAIN_OEUVRE[rangDeLaDuree(-3)].jours, 1);
});

cas("son équipe : des jours d'homme au prix du jour, comme la préparation l'écrit", () => {
  const l = ligneDeSonEquipe(2, 2, "280");
  assert.deepEqual(l, { libelle: "Main d’œuvre", quantite: "4", unite: "jour/homme", prixUnitaire: "280.00", hommes: 2 });
  assert.equal(montantDeLaMainOeuvre(l), "1120.00");
});

cas("une demi-journée à trois : 1,5 jour d'homme", () => {
  assert.equal(ligneDeSonEquipe(3, 0.5, "300").quantite, "1.5");
});

cas("sans tarif au jour/homme, la ligne arrive À CHIFFRER, jamais à zéro", () => {
  for (const t of [null, "", "0", "abc"]) {
    const l = ligneDeSonEquipe(2, 2, t);
    assert.equal(l.prixUnitaire, null, `tarif « ${t} »`);
    assert.equal(montantDeLaMainOeuvre(l), null);
  }
});

cas("un partenaire : son prix multiplié par la marge de la main d'œuvre", () => {
  const [p] = prixDesPartenaires([candidat({})], { materiel: null, mainOeuvre: "1.20" });
  assert.equal(p.venteHt, "456.00");
  assert.equal(p.marge, "1.20");
  assert.equal(p.margePropre, false);
  const l = ligneDeSonPartenaire(p, 3);
  // **Le nom du partenaire ne part pas chez le client** (sa réponse du
  // 19 novembre 2026 : « le retirer »). La ligne s'imprime sur le PDF et la
  // page du client ; le partenaire reste dans le calcul, pour lui seul.
  assert.deepEqual(l, { libelle: "Main d’œuvre", quantite: "3", unite: "journée", prixUnitaire: "456.00" });
  assert.ok(!l.libelle.includes("Carrelage Morin"), `le nom du partenaire est sur la ligne : « ${l.libelle} »`);
  assert.equal(montantDeLaMainOeuvre(l), "1368.00");
});

cas("sa marge à lui passe avant celle de la main d'œuvre", () => {
  const [p] = prixDesPartenaires([candidat({ prixHt: "60", unite: "heure", margePropre: "1.35" })], { materiel: null, mainOeuvre: "1.20" });
  assert.equal(p.venteHt, "81.00");
  assert.equal(p.margePropre, true);
  assert.equal(montantDeLaMainOeuvre(ligneDeSonPartenaire(p, 6.5)), "526.50");
});

cas("sans aucune marge, le prix du partenaire n'est pas recopié : à chiffrer", () => {
  const [p] = prixDesPartenaires([candidat({})], { materiel: null, mainOeuvre: null });
  assert.equal(p.venteHt, null);
  assert.equal(ligneDeSonPartenaire(p, 2).prixUnitaire, null);
});

// Sa question du 28 décembre 2026 : en franchise, ce qu'il paie à son
// partenaire, TVA comprise, est ce qui lui coûte (`coutDAchat`).
cas("en franchise, le partenaire se chiffre sur ce qu'il paie, TVA comprise", () => {
  const sp = (t: string) => t.replace(/[\u00a0\u202f]/g, " ");
  const [p] = prixDesPartenaires([candidat({}, "franchise")], { materiel: null, mainOeuvre: "1.20" });
  assert.equal(p.venteHt, "547.20");
  assert.equal(sp(prixEnMots(p)), "456 € TTC la journée");
  assert.equal(avecLaMarge(p, "1.10").venteHt, "501.60");
  assert.match(sp(mainOeuvreDUnPartenaire(p, 2).calcul), /^2 jours × 456 € TTC, plus 20 %/);
  // Soumis à la TVA : la phrase d'avant, sans un mot de plus.
  assert.equal(sp(prixEnMots(prixDesPartenaires([candidat({})], { materiel: null, mainOeuvre: "1.20" })[0])), "380 € la journée");
});

cas("en franchise, un partenaire dont la TVA est à donner laisse la ligne à chiffrer, et le dit", () => {
  const sp = (t: string) => t.replace(/[\u00a0\u202f]/g, " ");
  const [p] = prixDesPartenaires([candidat({ tauxTva: null }, "franchise")], { materiel: null, mainOeuvre: "1.20" });
  assert.equal(p.venteHt, null);
  assert.equal(avecLaMarge(p, "1.10").venteHt, null);
  assert.equal(sp(prixEnMots(p)), "380 € HT la journée, TVA à donner");
  assert.equal(mainOeuvreDUnPartenaire(p, 2).calcul, "TVA de ce prix à donner : la ligne arrivera à chiffrer.");
  assert.equal(mainOeuvreDUnPartenaire(p, 2).montant, null);
});

cas("un fournisseur de matériel n'est pas un partenaire de main d'œuvre", () => {
  assert.equal(prixDesPartenaires([candidat({ rubrique: "fournisseur" })], { materiel: "1.3", mainOeuvre: "1.2" }).length, 0);
});

cas("une quantité se tape avec une virgule, et zéro n'en est pas une", () => {
  assert.equal(quantiteTapee("6,5"), 6.5);
  assert.equal(quantiteTapee("40 m"), 40);
  assert.equal(quantiteTapee("0"), null);
  assert.equal(quantiteTapee("abc"), null);
  // **Le signe ne tombe plus** (le défaut relevé le 19 décembre 2026) : tout ce
  // qui n'était pas chiffre était retiré, si bien que « -5 » valait 5 et
  // « 1/2 » 12. La quantité se lit par LA lecture d'un nombre tapé.
  assert.equal(quantiteTapee("-5"), null, "« -5 » se lit 5");
  assert.equal(quantiteTapee("1/2"), null, "« 1/2 » se lit 12");
  assert.equal(quantiteTapee("12/03"), null, "« 12/03 » se lit 1 203");
  assert.equal(quantiteTapee("1 234,5"), 1234.5);
  assert.equal(quantiteTapee("99999"), 99999);
  assert.equal(quantiteTapee("100000"), null);
  assert.equal(quantiteTapee(""), null);
});

cas("une quantité refusée dit pourquoi, avec la phrase de toute case", () => {
  // La case quittée sur un refus reprend sa valeur et dit cette phrase
  // (`useCaseQuiRefuse`) ; vide ou à zéro, le calcul dit « au-dessus de zéro ».
  assert.deepEqual(lireLaQuantiteTapee("-5"), { ok: false, raison: "Une quantité ne se tape pas en négatif." });
  assert.deepEqual(lireLaQuantiteTapee("1/2"), { ok: false, raison: "« 1/2 » n'est pas une quantité." });
  assert.deepEqual(lireLaQuantiteTapee("abc"), { ok: false, raison: "« abc » n'est pas une quantité." });
  assert.deepEqual(lireLaQuantiteTapee("100000"), { ok: false, raison: "« 100000 » est trop grand." });
  assert.deepEqual(lireLaQuantiteTapee("40 m"), { ok: true, quantite: 40 });
  assert.deepEqual(lireLaQuantiteTapee(""), { ok: true, quantite: null });
  assert.deepEqual(lireLaQuantiteTapee("0"), { ok: true, quantite: null });
  assert.deepEqual(lireLaQuantiteTapee("0,001"), { ok: true, quantite: null }, "une quantité arrondie à zéro passe pour une quantité");
});

cas("les unités de la main d'œuvre tiennent en base, au lieu de retomber en « u »", () => {
  assert.equal(uniteAdmise("jour/homme"), "jour/homme");
  assert.equal(uniteAdmise("jours homme"), "jour/homme");
  assert.equal(uniteAdmise("j/h"), "jour/homme");
  assert.equal(uniteAdmise("journée"), "jour");
  assert.equal(uniteAdmise("jours"), "jour");
  assert.equal(uniteAdmise("m"), "ml");
  // Les unités d'avant ne bougent pas.
  assert.equal(uniteAdmise("heure"), "h");
  assert.equal(uniteAdmise("m²"), "m²");
  assert.equal(uniteAdmise("tonne"), null);
});

cas("répartie : la part entre dans le prix unitaire, la quantité ne bouge pas", () => {
  const [r] = partsAppliquees([{ id: "a", quantite: "12", prixUnitaire: "18", partMainDoeuvre: null }], { a: "150.00" });
  assert.deepEqual(r, { id: "a", prixUnitaire: "30.50", montant: "366.00", partMainDoeuvre: "150.00", partPosee: "150.00" });
});

cas("une part qui ne tombe pas juste se garde AU CENTIME que le prix rend", () => {
  const [r] = partsAppliquees([{ id: "a", quantite: "7", prixUnitaire: "10", partMainDoeuvre: null }], { a: "150" });
  // 70 + 150 = 220 sur 7 m² : 31,43 € le m², donc 220,01 €, donc 150,01 € posés.
  assert.equal(r.prixUnitaire, "31.43");
  assert.equal(r.montant, "220.01");
  assert.equal(r.partPosee, "150.01");
});

cas("une seconde répartition s'ajoute à la première", () => {
  const [r] = partsAppliquees([{ id: "a", quantite: "1", prixUnitaire: "300", partMainDoeuvre: "100.00" }], { a: "50" });
  assert.equal(r.partMainDoeuvre, "150.00");
  assert.equal(r.montant, "350.00");
});

cas("une ligne sans quantité, ou une part nulle, ne reçoit rien", () => {
  assert.deepEqual(partsAppliquees([{ id: "a", quantite: "0", prixUnitaire: "10", partMainDoeuvre: null }], { a: "50" }), []);
  assert.deepEqual(partsAppliquees([{ id: "a", quantite: "2", prixUnitaire: "10", partMainDoeuvre: null }], { a: "0" }), []);
  assert.deepEqual(partsAppliquees([{ id: "a", quantite: "2", prixUnitaire: "10", partMainDoeuvre: null }], {}), []);
});

cas("« dont main d'œuvre HT » compte les parts réparties, comme les lignes de main d'œuvre", () => {
  assert.equal(
    mainDoeuvreDesLignes([
      { mainDoeuvre: true, montant: "500" },
      { mainDoeuvre: false, montant: "366", partMainDoeuvre: "150" },
      { mainDoeuvre: false, montant: "96" },
    ]),
    "650.00"
  );
});

cas("une part ne compte jamais plus que la ligne, si le prix a baissé depuis", () => {
  assert.equal(mainDoeuvreDesLignes([{ mainDoeuvre: false, montant: "80", partMainDoeuvre: "150" }]), "80.00");
  assert.equal(mainDoeuvreDesLignes([{ mainDoeuvre: false, montant: "80", partMainDoeuvre: "-5" }]), null);
});

// ── SUR LA FACTURE — la même feuille, le 4 novembre 2026 ──────────────────
// « dont main d'œuvre HT » y reste un montant gardé (lecture B, §459) : la
// feuille qui ajoute une main d'œuvre l'y AJOUTE, bornée comme une saisie.

cas("sur la facture, la main d'œuvre ajoutée s'ajoute à « dont »", () => {
  assert.equal(mainDoeuvreApresUnAjout(null, "1120.00", "1520.00"), "1120.00");
  assert.equal(mainDoeuvreApresUnAjout("380.00", "560.00", "2500.00"), "940.00");
});

cas("« dont » ne dépasse jamais le total HT, même après un ajout", () => {
  assert.equal(mainDoeuvreApresUnAjout("900.00", "560.00", "1200.00"), "1200.00");
});

cas("une main d'œuvre à chiffrer ne change pas « dont » : rien ne s'invente", () => {
  assert.equal(mainDoeuvreApresUnAjout(null, null, "800.00"), null);
  assert.equal(mainDoeuvreApresUnAjout("380.00", null, "800.00"), "380.00");
});

// ── LE PARTENAIRE PRIS SUR LA QUESTION DE LA DICTÉE (son « B » du 4 novembre 2026) ──
// Planche `appli/soignee/main-oeuvre-dictee-partenaires.html` : la carte
// « Avant de chiffrer » et la feuille du devis lisent les MÊMES règles.

const [durand] = prixDesPartenaires(
  [candidat({ id: "d1", nom: "Démontage sur corde", unite: "journée", prixHt: "450", societeNom: "Élagage Durand", margePropre: "1.35" })],
  { materiel: null, mainOeuvre: "1.20" }
);
const [aLHeure] = prixDesPartenaires(
  [candidat({ id: "d2", nom: "Élagage", unite: "heure", prixHt: "60", societeNom: "Élagage Durand", margePropre: null })],
  { materiel: null, mainOeuvre: "1.20" }
);

cas("à la journée, le partenaire prend les jours dictés, quoi que l'écran envoie", () => {
  assert.equal(quantiteDuPartenaire(durand, 2, 99), 2);
  assert.equal(quantiteDuPartenaire(durand, 0.5, null), 0.5);
});

cas("à l'heure ou au forfait, la quantité est celle qu'il tape, au-dessus de zéro", () => {
  assert.equal(quantiteDuPartenaire(aLHeure, 2, 10), 10);
  assert.equal(quantiteDuPartenaire(aLHeure, 2, 0), null);
  assert.equal(quantiteDuPartenaire(aLHeure, 2, null), null);
  assert.equal(quantiteDuPartenaire(aLHeure, 2, 100000), null);
  // **Au centième d'abord, puis au-dessus de zéro** (la revue des oublis du
  // 19 décembre 2026) : comparé avant d'être arrondi, 0,001 heure passait le
  // contrôle et s'écrivait 0. La case, le calcul et le serveur lisent la même
  // règle (`quantiteAdmise`).
  assert.equal(quantiteDuPartenaire(aLHeure, 2, 0.001), null, "0,001 heure s'écrit 0 heure");
  assert.equal(quantiteDuPartenaire(aLHeure, 2, 1.005), 1.01);
  assert.equal(quantiteDuPartenaire(aLHeure, 2, 99999), 99999);
});

cas("2 jours × 450 €, plus 35 %, font 1 215 €, sur une ligne qui ne le nomme pas", () => {
  const m = mainOeuvreDUnPartenaire(durand, 2);
  assert.equal(m.montant, "1215.00");
  assert.equal(m.ligne.libelle, "Main d’œuvre");
  // La marge se dit en pour cent depuis sa planche B du 20 novembre 2026.
  assert.equal(m.calcul.replace(/\s/g, " "), "2 jours × 450 €, plus 35 %");
});

cas("0 % sur un partenaire : son prix tel quel, et la phrase dit « sans marge »", () => {
  const [tel] = prixDesPartenaires(
    [candidat({ id: "d4", nom: "Démontage sur corde", unite: "journée", prixHt: "450", societeNom: "Élagage Durand", margePropre: "1.00" })],
    { materiel: null, mainOeuvre: "1.20" }
  );
  const m = mainOeuvreDUnPartenaire(tel, 2);
  assert.equal(m.montant, "900.00");
  assert.equal(m.calcul.replace(/\s/g, " "), "2 jours × 450 €, sans marge");
});

cas("une marge à donner sur la main d'œuvre : la main d'œuvre arrive à chiffrer, et la phrase le dit", () => {
  const [sansMarge] = prixDesPartenaires(
    [candidat({ id: "d3", nom: "Élagage", unite: "heure", prixHt: "60", societeNom: "Élagage Durand", margePropre: null })],
    { materiel: null, mainOeuvre: null }
  );
  const m = mainOeuvreDUnPartenaire(sansMarge, 4);
  assert.equal(m.montant, null);
  assert.match(m.calcul, /arrivera à chiffrer/);
});

// ── SA MARGE TAPÉE DANS LA FEUILLE, ET SES GARS — sa plainte du 16 décembre 2026 ──
// *« quand j'ajoute celle de mes partenaires elle s'affiche à 0 »* : sans marge
// enregistrée, la feuille disait « à donner » sans case où la donner, et la
// ligne partait à chiffrer. *« je veux pouvoir marquer le nombre de gars pour
// les partenaires comme pour moi »*.

const [arbres] = prixDesPartenaires(
  [candidat({ id: "a1", nom: "M.O", unite: "journée", prixHt: "350", societeNom: "Arbres des jardins", margePropre: null })],
  { materiel: null, mainOeuvre: null }
);

cas("sans marge enregistrée, la marge tapée dans la feuille chiffre la ligne", () => {
  assert.equal(mainOeuvreDUnPartenaire(arbres, 1).montant, null, "sans marge, rien ne s'invente");
  const m = mainOeuvreDUnPartenaire(avecLaMarge(arbres, "1.20"), 1);
  assert.equal(m.montant, "420.00");
  assert.equal(m.ligne.prixUnitaire, "420.00");
  assert.equal(m.calcul.replace(/\s/g, " "), "1 jour × 350 €, plus 20 %");
});

cas("0 % tapé vend à son prix et le dit ; une case vidée laisse à chiffrer", () => {
  assert.equal(mainOeuvreDUnPartenaire(avecLaMarge(arbres, "1.00"), 2).montant, "700.00");
  assert.match(mainOeuvreDUnPartenaire(avecLaMarge(arbres, "1.00"), 2).calcul, /sans marge/);
  assert.equal(mainOeuvreDUnPartenaire(avecLaMarge(durand, null), 2).montant, null, "vide n'est pas « sans marge »");
});

cas("la marge tapée passe avant la sienne, et le calcul suit celle de la base", () => {
  // Durand a 35 % sur sa fiche : 450 × 1,10 = 495 € la journée.
  assert.equal(mainOeuvreDUnPartenaire(avecLaMarge(durand, "1.10"), 2).montant, "990.00");
});

cas("ses gars : 2 hommes × 2 jours × 350 €, plus 20 %, font 4 jours sur la ligne", () => {
  const m = mainOeuvreDUnPartenaire(avecLaMarge(arbres, "1.20"), 2, 2);
  assert.equal(m.ligne.quantite, "4");
  assert.equal(m.ligne.prixUnitaire, "420.00");
  assert.equal(m.montant, "1680.00");
  assert.equal(m.calcul.replace(/\s/g, " "), "2 hommes × 2 jours × 350 €, plus 20 %");
});

cas("à l'heure aussi : 3 hommes × 6,5 heures", () => {
  const m = mainOeuvreDUnPartenaire(aLHeure, 6.5, 3);
  assert.equal(m.ligne.quantite, "19.5");
  assert.equal(m.montant, "1404.00");
});

cas("au forfait ou au m², les hommes ne comptent pas", () => {
  const [auM2] = prixDesPartenaires(
    [candidat({ id: "m2", nom: "Pose de gazon", unite: "m²", prixHt: "8", margePropre: "1.20" })],
    { materiel: null, mainOeuvre: null }
  );
  assert.equal(seCompteEnHommes("m²"), false);
  assert.equal(seCompteEnHommes("forfait"), false);
  assert.equal(seCompteEnHommes("journée"), true);
  assert.equal(seCompteEnHommes("heure"), true);
  assert.equal(mainOeuvreDUnPartenaire(auM2, 40, 3).ligne.quantite, "40");
});

cas("le prix se dit comme sur sa fiche", () => {
  assert.equal(prixEnMots(durand).replace(/\s/g, " "), "450 € la journée");
  assert.equal(prixEnMots(aLHeure).replace(/\s/g, " "), "60 € l’heure");
});

cas("son choix garde le partenaire, et ce qui ne se lit pas n'y entre pas", () => {
  const lu = lireChoix(ecrireChoix({ mode: "ligne", parts: {}, retires: [], partenaire: { prixId: "d1", quantite: 2 } }));
  assert.deepEqual(lu?.partenaire, { prixId: "d1", quantite: 2 });
  for (const abime of [{ prixId: 4, quantite: 2 }, { prixId: "", quantite: 2 }, { prixId: "d1", quantite: -1 }, { prixId: "d1", quantite: "2" }, "d1"]) {
    const l = lireChoix(JSON.stringify({ mode: "reparti", parts: {}, retires: [], partenaire: abime }));
    assert.equal(l?.mode, "reparti", "le reste du choix se lit toujours");
    assert.equal(l?.partenaire, undefined, `un partenaire abîmé est écarté : ${JSON.stringify(abime)}`);
  }
  assert.equal(lireChoix(ecrireChoix({ mode: "reparti", parts: {}, retires: [] }))?.partenaire, undefined);
});

// ── LA CARTE DE LA DICTÉE CHIFFRE COMME LA FEUILLE — 16 décembre 2026 ──────────
// La carte n'avait ni la marge ni les gars de la feuille : ses gars et sa marge
// partent dans sa réponse, et la même règle les chiffre aux deux endroits.

cas("sa réponse garde ses gars et sa marge, telles qu'il les a posées", () => {
  const choisi = { prixId: "a1", quantite: 2, hommes: 2, margeTapee: "20" };
  assert.deepEqual(lireChoix(ecrireChoix({ mode: "ligne", parts: {}, retires: [], partenaire: choisi }))?.partenaire, choisi);
  // Le serveur seul les relit (`relirePartenaire`) : écartés ici, ils rendraient
  // le devis à son équipe sans le dire.
  const abimes = lireChoix(JSON.stringify({ mode: "ligne", parts: {}, retires: [], partenaire: { prixId: "a1", quantite: 2, hommes: "x", margeTapee: 7 } }));
  assert.equal(abimes?.partenaire?.prixId, "a1", "le partenaire reste, et le serveur dira ce qui ne se lit pas");
  assert.ok(Number.isNaN(abimes?.partenaire?.hommes));
  assert.equal(abimes?.partenaire?.margeTapee, "7");
});

cas("la même règle à l'écran : 2 hommes × 2 jours × 350 €, plus 20 %, font 1 680 €", () => {
  const vu = partenaireALEcran(arbres, { jours: 2, quantite: 99, hommes: 2, margeTapee: "20" });
  assert.equal(vu.quantite, 2, "à la journée, les jours du chantier, quoi que l'écran tape");
  assert.equal(vu.montant, "1680.00");
  assert.equal(vu.ligne?.quantite, "4");
  assert.equal(vu.calcul.replace(/\s/g, " "), "2 hommes × 2 jours × 350 €, plus 20 %");
});

cas("à l'écran, une marge vide laisse à chiffrer, une marge illisible ne pose rien", () => {
  const vide = partenaireALEcran(arbres, { jours: 2, quantite: null, hommes: 1, margeTapee: "" });
  assert.equal(vide.montant, null);
  assert.ok(vide.ligne, "la ligne se pose, à chiffrer");
  assert.match(vide.calcul, /Sans marge/);
  const illisible = partenaireALEcran(arbres, { jours: 2, quantite: null, hommes: 1, margeTapee: "beaucoup" });
  assert.equal(illisible.ligne, null);
  assert.match(illisible.calcul, /pour cent/);
});

cas("à l'écran, au m² ses gars ne comptent pas, et une quantité vide ne pose rien", () => {
  const [auM2] = prixDesPartenaires(
    [candidat({ id: "m2", nom: "Pose de gazon", unite: "m²", prixHt: "8", margePropre: "1.20" })],
    { materiel: null, mainOeuvre: null }
  );
  const vu = partenaireALEcran(auM2, { jours: 2, quantite: 40, hommes: 3, margeTapee: "20" });
  assert.equal(vu.hommes, 1);
  assert.equal(vu.ligne?.quantite, "40");
  assert.equal(partenaireALEcran(auM2, { jours: 2, quantite: null, hommes: 1, margeTapee: "20" }).ligne, null);
});

cas("la question dit le total qu'elle partage, et se tait quand il n'y en a pas", () => {
  assert.match(questionDeLaMainOeuvre("1215.00"), /^Où mettre les 1\s?215\s€ de main d'œuvre \?$/);
  assert.equal(questionDeLaMainOeuvre(null), "Où mettre la main d'œuvre ?");
});

// ── TOUT S'ADDITIONNE SUR UNE LIGNE — sa demande du 25 décembre 2026 ───────
// « Si j'ajoute une main d'œuvre, je quitte puis je rajoute une main d'œuvre,
// ça ne les additionne pas, il faut ! », et son équipe avec ses partenaires
// dans le même geste, sur une seule ligne. La feuille (son total) et le
// serveur (la ligne écrite) lisent `mainDoeuvreAdditionnee`.

cas("sa ligne posée se lit en morceau : à chiffrer sans prix, ses hommes gardés, jamais inventés", () => {
  assert.deepEqual(morceauDeSaLigne({ quantite: "4", prixUnitaire: "400.00", unite: "jour/homme", hommesMainDoeuvre: 2 }), {
    libelle: "",
    quantite: "4",
    unite: "jour/homme",
    prixUnitaire: "400.00",
    hommes: 2,
  });
  const aChiffrer = morceauDeSaLigne({ libelle: "Main d’œuvre", quantite: "1", prixUnitaire: "0.00", unite: "forfait", aChiffrer: true, hommesMainDoeuvre: null });
  assert.equal(aChiffrer.prixUnitaire, null, "son zéro à chiffrer serait lu comme un prix");
  assert.ok(!("hommes" in aChiffrer), "des hommes inventés");
});

cas("la ligne de son équipe dit ses hommes, celle d'un partenaire n'en a pas", () => {
  assert.equal(ligneDeSonEquipe(3, 2, "400").hommes, 3);
  assert.equal(ligneDeSonPartenaire(prixDesPartenaires([candidat({})], { materiel: null, mainOeuvre: "1.20" })[0], 2).hommes, undefined);
});

const deLaLigne = (r: ReturnType<typeof mainDoeuvreAdditionnee>) =>
  r.ok ? { quantite: r.ligne.quantite, unite: r.ligne.unite, prix: r.ligne.prixUnitaire, montant: montantDeLaMainOeuvre(r.ligne), hommes: r.ligne.hommes } : r.raison;

cas("sa ligne de 3 jour/homme, plus 1 homme × 1 jour au même prix : 4 jour/homme, 1 600 €", () => {
  const sienne = { libelle: "Main d’œuvre", quantite: "3", unite: "jour/homme", prixUnitaire: "400.00", hommes: 1 };
  assert.deepEqual(deLaLigne(mainDoeuvreAdditionnee([sienne, ligneDeSonEquipe(1, 1, "400")])), {
    quantite: "4",
    unite: "jour/homme",
    prix: "400.00",
    montant: "1600.00",
    hommes: 1,
  });
});

cas("son équipe et 2 gars d'un partenaire 1,5 jour : les jours s'additionnent, au prix qui rend la somme", () => {
  const morin = avecLaMarge(prixDesPartenaires([candidat({ prixHt: "300" })], { materiel: null, mainOeuvre: null })[0], "1.20");
  const partenaire = mainOeuvreDUnPartenaire(morin, 1.5, 2).ligne; // 3 jours à 360 €, 1 080 €
  assert.deepEqual(deLaLigne(mainDoeuvreAdditionnee([ligneDeSonEquipe(1, 2, "400"), partenaire])), {
    quantite: "5",
    unite: "jour/homme",
    prix: "376.00",
    montant: "1880.00",
    hommes: undefined,
  });
});

cas("un prix moyen qui ne rend pas la somme au centime : 1 forfait au total exact", () => {
  // 3 × 400 € + 1,5 × 333,33 € = 1 700 € ; 1 700 / 4,5 = 377,78, qui ferait 1 700,01 €.
  const r = mainDoeuvreAdditionnee([
    ligneDeSonEquipe(3, 1, "400"),
    { libelle: "Main d’œuvre", quantite: "1.5", unite: "journée", prixUnitaire: "333.33" },
  ]);
  assert.deepEqual(deLaLigne(r), { quantite: "1", unite: "forfait", prix: "1700.00", montant: "1700.00", hommes: undefined });
});

cas("des heures mêlées à ses jours : 1 forfait, au total exact", () => {
  const r = mainDoeuvreAdditionnee([
    ligneDeSonEquipe(2, 1, "400"),
    { libelle: "Main d’œuvre", quantite: "3", unite: "h", prixUnitaire: "60.00" },
  ]);
  assert.deepEqual(deLaLigne(r), { quantite: "1", unite: "forfait", prix: "980.00", montant: "980.00", hommes: undefined });
});

cas("un morceau à chiffrer ne s'additionne pas, seul il passe tel quel", () => {
  const aChiffrer = ligneDeSonEquipe(2, 1, null);
  assert.match(String(deLaLigne(mainDoeuvreAdditionnee([aChiffrer, ligneDeSonEquipe(1, 1, "400")]))), /à chiffrer ne s’additionne pas/);
  const seul = mainDoeuvreAdditionnee([aChiffrer]);
  assert.ok(seul.ok && seul.ligne.prixUnitaire === null && seul.ligne.quantite === "2");
  assert.equal(mainDoeuvreAdditionnee([]).ok, false);
});

console.log(`\n${echecs === 0 ? "✅" : "❌"} La feuille de la main d'œuvre — ${echecs} échec(s).`);
process.exit(echecs === 0 ? 0 : 1);
