import assert from "node:assert/strict";
import {
  achatAutoliquide,
  casesDeLaDeclaration,
  nomDeFournisseur,
  tvaAutoliquidee,
  achatComplet,
  factureRepasExigee,
  montantSaisi,
  motDesPieces,
  natureEnMots,
  pourquoiMoinsQueLeTicket,
  recuperation,
  refusDuTicket,
  saisieDepuisLaLecture,
  tvaDuTicket,
  tvaDepuisTtc,
  type AchatARecuperer,
} from "../src/lib/achat-tva";

// La TVA d'un achat.
//
// **Le défaut que cette suite empêche ne se voit sur aucune capture.** Un
// relevé faux d'un cinquième affiche un total parfaitement plausible : rien,
// à l'écran, ne distingue 20,00 € de 24,00 €. On s'en aperçoit devant le
// comptable, un an plus tard.

let echecs = 0;
function cas(nom: string, f: () => void) {
  try { f(); console.log(`  ✓ ${nom}`); }
  catch (e) { echecs++; console.error(`  ✗ ${nom}\n    ${(e as Error).message}`); }
}

console.log("=== La TVA d'un achat, et le reste à payer ===\n");

// **LE PIÈGE PRINCIPAL.** Un total de ticket est TTC : la taxe est DEDANS.
// 120 × 0,20 = 24 € est le calcul qu'on fait de tête, et il est faux — c'est
// 20 €. Un cinquième d'écart sur chaque ticket, toute l'année.
cas("la TVA se retire d'un total qui la contient, jamais ne s'y ajoute", () => {
  assert.equal(tvaDepuisTtc(120, 20), 20);
  assert.notEqual(tvaDepuisTtc(120, 20), 24);
});

cas("les taux réduits tombent juste", () => {
  assert.equal(tvaDepuisTtc(110, 10), 10);
  assert.equal(tvaDepuisTtc(105.5, 5.5), 5.5);
});

cas("le résultat est arrondi au centime, pas à quatorze décimales", () => {
  const t = tvaDepuisTtc(96, 20);
  assert.equal(t, 16);
  assert.equal(String(t).split(".")[1]?.length ?? 0 <= 2, true);
  assert.equal(tvaDepuisTtc(42.5, 20), 7.08);
});

// **Le demi centime, sa réponse du 29 décembre 2026 (« Faut faire ce qu'il y a
// de mieux »).** Calculée en flottant, la TVA d'un total tombant pile sur un
// demi centime s'arrondissait au hasard de l'écriture binaire : 0,09 € à 20 %
// donnait 0,02 €, mais 0,15 € donnait 0,02 € au lieu de 0,03 €, et 0,03 €
// donnait 0. À 20 %, 42 357 totaux sur 400 000 (0,01 à 4 000 €). La règle :
// la TVA au centime le plus proche, la moitié vers le haut, comme la caisse.
cas("la TVA d'un total qui tombe sur un demi centime s'arrondit vers le haut, toujours", () => {
  assert.equal(tvaDepuisTtc(0.03, 20), 0.01);
  assert.equal(tvaDepuisTtc(0.09, 20), 0.02);
  assert.equal(tvaDepuisTtc(0.15, 20), 0.03);
  assert.equal(tvaDepuisTtc(12.03, 20), 2.01);
});

cas("à chaque centime de 0,01 à 4 000 €, à chaque taux, la TVA est celle du calcul exact", () => {
  // En centimes entiers : TVA = total × taux / (100 + taux), la moitié vers le haut.
  for (const taux of [2.1, 5.5, 8.5, 10, 13, 20]) {
    const t100 = Math.round(taux * 100);
    for (let c = 1; c <= 400000; c++) {
      const attendu = Math.floor((2 * c * t100 + (10000 + t100)) / (2 * (10000 + t100)));
      const lu = tvaDepuisTtc(c / 100, taux);
      if (lu !== attendu / 100) assert.fail(`${(c / 100).toFixed(2)} € à ${taux} % : ${lu} au lieu de ${(attendu / 100).toFixed(2)}`);
    }
  }
});

cas("rien de calculable ne rend rien — jamais zéro", () => {
  assert.equal(tvaDepuisTtc(null, 20), null);
  assert.equal(tvaDepuisTtc(120, null), null);
  assert.equal(tvaDepuisTtc(120, 0), null);
  assert.equal(tvaDepuisTtc(120, -20), null);
  assert.equal(tvaDepuisTtc(-10, 20), null);
  assert.equal(tvaDepuisTtc(NaN, 20), null);
});

// **Zéro serait un mensonge** : il se lit « cet achat n'a pas de TVA », alors
// que la vérité est « on ne sait pas ».
cas("un total nul reste un total, et rend zéro", () => {
  assert.equal(tvaDepuisTtc(0, 20), 0);
});

cas("un montant se tape comme le patron l'écrit", () => {
  assert.equal(montantSaisi("16,00 €"), 16);
  assert.equal(montantSaisi("16.00"), 16);
  assert.equal(montantSaisi("1 234,50 €"), 1234.5);
  assert.equal(montantSaisi("1 234,50"), 1234.5);
  assert.equal(montantSaisi("  7,08  "), 7.08);
});

cas("UN MONTANT TAPÉ SE LIT PAR LA LECTURE DES CHIFFRES, sans coller ce qui l'entoure (vague 2 des doublons)", () => {
  // Tout ce qui n'était pas chiffre était retiré, puis les chiffres collés :
  // « 12/03 » valait 1 203 €, « 1e3 » 13 €, « 45,90 (2 articles) » 45,9 €.
  // Et l'arrondi en nombre à virgule rendait « 1,005 » à 1 €.
  for (const texte of ["12/03", "1e3", "0x10", "45,90 (2 articles)", "12 50", "12€50"]) {
    assert.equal(montantSaisi(texte), null, `« ${texte} »`);
  }
  assert.equal(montantSaisi("1,005"), 1.01);
  assert.equal(montantSaisi("1.234,56"), 1234.56);
  assert.equal(montantSaisi("1 234,56"), 1234.56);
  assert.equal(montantSaisi("0"), 0, "une TVA de zéro est un montant");
  assert.equal(montantSaisi("5,5"), 5.5);
  // Le taux du ticket se tape dans ce champ aussi : « 20 % » reste 20, en
  // attendant la lecture des taux (cas 5 de l'inventaire).
  assert.equal(montantSaisi("20 %"), 20);
  assert.equal(tvaDuTicket("12/03", 50), null, "une TVA illisible n'est pas un ticket sans TVA");
});

cas("ce qui n'est pas un nombre ne devient pas zéro", () => {
  assert.equal(montantSaisi(""), null);
  assert.equal(montantSaisi("   "), null);
  assert.equal(montantSaisi("€"), null);
  assert.equal(montantSaisi("abc"), null);
  assert.equal(montantSaisi(null), null);
  assert.equal(montantSaisi(undefined), null);
});

// **Le fournisseur et la TVA suffisent.** Un ticket qui n'affiche que
// « TVA 3,20 € » doit pouvoir être enregistré : exiger le total reviendrait à
// refuser l'achat, et un achat refusé est un achat perdu.
cas("un achat tient avec un fournisseur et une TVA, sans le total", () => {
  assert.equal(achatComplet("Station Total", 3.2), true);
  assert.equal(achatComplet("Station Total", 0), true);
});

cas("sans fournisseur ou sans TVA, l'achat n'est pas enregistrable", () => {
  assert.equal(achatComplet("", 16), false);
  assert.equal(achatComplet("   ", 16), false);
  assert.equal(achatComplet("Station Total", null), false);
  assert.equal(achatComplet("Station Total", -1), false);
});

// ─── Ce qui se récupère — sa demande du 13 octobre 2026 ─────────────────────
//
// *« Chaque entrée et chaque sortie doit être notée, mais si c'est une
// catégorie où il ne récupère pas la TVA, elle ne doit pas être
// comptabilisée. »* Avant, tout achat comptait en entier : un hôtel faisait
// baisser la TVA à payer. Planche : `appli/tva-ticket-carburant.html`.

const base: AchatARecuperer = {
  nature: "materiel",
  vehicule: null,
  repas: null,
  avecQui: null,
  pourquoi: null,
  justificatif: false,
  totalTtc: null,
  tauxTva: null,
  tvaTicket: 10,
};

cas("le plein d'un utilitaire se récupère en entier", () => {
  const r = recuperation({ ...base, nature: "carburant", vehicule: "utilitaire" });
  assert.equal(r.tvaRecuperee, 10);
  assert.deepEqual(r.manques, []);
});

// **Sa question : « c'est pas 20 % plutôt ? ».** Non : 20 % est le taux de la
// TVA dans le plein ; 80 % est la part de cette TVA que l'État rend pour une
// voiture. Un plein de 60 € porte 10 € de TVA, la voiture en récupère 8.
cas("le plein d'une voiture récupère 80 % de sa TVA, pas 20 %", () => {
  const r = recuperation({ ...base, nature: "carburant", vehicule: "voiture" });
  assert.equal(r.tvaRecuperee, 8);
  assert.notEqual(r.tvaRecuperee, 2);
});

cas("un carburant sans véhicule dit qu'il manque, il ne suppose pas", () => {
  const r = recuperation({ ...base, nature: "carburant", vehicule: null });
  assert.equal(r.tvaRecuperee, 0);
  assert.deepEqual(r.manques, ["le véhicule"]);
});

cas("l'hôtel, le train et le repas perso sont notés, jamais comptés", () => {
  assert.equal(recuperation({ ...base, nature: "hotel" }).tvaRecuperee, 0);
  assert.equal(recuperation({ ...base, nature: "transport" }).tvaRecuperee, 0);
  assert.equal(recuperation({ ...base, nature: "repas", repas: "perso" }).tvaRecuperee, 0);
});

cas("le matériel et « autre » comptent en entier, comme avant", () => {
  assert.equal(recuperation({ ...base, nature: "materiel" }).tvaRecuperee, 10);
  assert.equal(recuperation({ ...base, nature: "autre" }).tvaRecuperee, 10);
});

// **Sa consigne : « qu'on ne puisse pas nous reprocher quoi que ce soit ».**
// BOI-TVA-DECLA-30-20-20 § 150 : la déduction est subordonnée à
// l'identification du client portée sur la note. Sans les trois preuves, le
// repas est noté mais sa TVA ne compte pas.
const affaires: AchatARecuperer = {
  ...base,
  nature: "repas",
  repas: "affaires",
  totalTtc: 86,
  tauxTva: 10,
  tvaTicket: 7.82,
};

cas("un repas d'affaires sans ses preuves ne compte pas, et dit ce qui manque", () => {
  const r = recuperation(affaires);
  assert.equal(r.tvaRecuperee, 0);
  assert.deepEqual(r.manques, ["avec qui", "pourquoi", "le nom de l’entreprise sur la note"]);
});

cas("des preuves faites d'espaces ne sont pas des preuves", () => {
  const r = recuperation({ ...affaires, avecQui: "   ", pourquoi: " ", justificatif: true });
  assert.equal(r.tvaRecuperee, 0);
  assert.deepEqual(r.manques, ["avec qui", "pourquoi"]);
});

cas("un repas d'affaires avec ses trois preuves compte en entier", () => {
  const r = recuperation({ ...affaires, avecQui: "M. Durand", pourquoi: "Devis du jardin", justificatif: true });
  assert.equal(r.tvaRecuperee, 7.82);
  assert.deepEqual(r.manques, []);
});

// § 140 : l'allègement de la note ne vaut que jusqu'à 150 € HT. 150 € HT à
// 10 % font 165 € TTC : le seuil se lit sur le HT, jamais sur le total payé.
cas("au delà de 150 € HT, c'est une facture qui est exigée, pas la note", () => {
  assert.equal(factureRepasExigee(165, 10), false);
  assert.equal(factureRepasExigee(165.01, 10), true);
  assert.equal(factureRepasExigee(160, 10), false);
  const r = recuperation({ ...affaires, totalTtc: 220, avecQui: "M. Durand", pourquoi: "Devis" });
  assert.deepEqual(r.manques, ["la facture au nom de l’entreprise"]);
});

// Un HT qu'on ne connaît pas ne se suppose pas sous le seuil : c'est la pièce
// la plus exigeante qu'on demande.
cas("sans total ni taux, la facture est exigée", () => {
  assert.equal(factureRepasExigee(null, 10), true);
  assert.equal(factureRepasExigee(86, null), true);
});

cas("un repas sans « affaires » ni « perso » ne compte pas", () => {
  const r = recuperation({ ...base, nature: "repas", repas: null });
  assert.equal(r.tvaRecuperee, 0);
  assert.deepEqual(r.manques, ["affaires ou perso"]);
});

cas("la liste dit ce qu'est l'achat, en phrase, et n'invente rien aux anciens", () => {
  const vide = { vehicule: null, repas: null, avecQui: null, facture: false };
  assert.equal(natureEnMots({ ...vide, nature: null }), null);
  assert.equal(natureEnMots({ ...vide, nature: "carburant", vehicule: "voiture" }), "Carburant d’une voiture");
  assert.equal(natureEnMots({ ...vide, nature: "repas", repas: "affaires", avecQui: " M. Durand " }), "Repas d’affaires avec M. Durand");
  assert.equal(natureEnMots({ ...vide, nature: "transport" }), "Train, taxi");
  // La facture d'un fournisseur entrée aux achats (migration 0248) : sa nature « Autre » ne dit rien d'elle.
  assert.equal(natureEnMots({ ...vide, nature: "autre", facture: true }), "Facture");
});

cas("la part se calcule sur la TVA du ticket, arrondie au centime", () => {
  const r = recuperation({ ...base, nature: "carburant", vehicule: "voiture", tvaTicket: 13.33 });
  assert.equal(r.tvaRecuperee, 10.66);
});

// **Sa remarque du 23 octobre 2026** : le comptable lit 8,33 € de TVA sur le
// ticket et 6,66 € au relevé, et rien ne dit pourquoi. Toute ligne qui compte
// MOINS que son ticket le dit ; une ligne qui compte tout se tait.
cas("une ligne qui compte moins que son ticket dit pourquoi, et sur combien", () => {
  const base = { vehicule: null, repas: null, tvaTicket: "8.33", tvaDeductible: "0" } as const;
  const attendu: [Parameters<typeof pourquoiMoinsQueLeTicket>[0], string][] = [
    [{ ...base, nature: "carburant", vehicule: "voiture", tvaDeductible: "6.66" }, "Voiture, 80 %"],
    [{ ...base, nature: "hotel" }, "Hôtel, non récupérable"],
    [{ ...base, nature: "transport" }, "Train, taxi, non récupérable"],
    [{ ...base, nature: "repas", repas: "perso" }, "Repas perso, non récupérable"],
    [{ ...base, nature: "repas", repas: "affaires" }, "Repas d’affaires, preuves à compléter"],
    [{ ...base, nature: "carburant" }, "Véhicule à choisir"],
    [{ ...base, nature: "repas" }, "Repas, affaires ou perso à choisir"],
  ];
  for (const [achat, mot] of attendu) {
    assert.deepEqual(pourquoiMoinsQueLeTicket(achat), { mot, tvaTicket: "8.33" }, mot);
  }
});

cas("une ligne qui compte toute sa TVA, ou un achat d'avant les natures, se tait", () => {
  const plein = { vehicule: "utilitaire", repas: null, tvaTicket: "8.33", tvaDeductible: "8.33" } as const;
  assert.equal(pourquoiMoinsQueLeTicket({ ...plein, nature: "carburant" }), null);
  assert.equal(pourquoiMoinsQueLeTicket({ ...plein, nature: "materiel" }), null);
  assert.equal(pourquoiMoinsQueLeTicket({ ...plein, nature: null, tvaDeductible: "0" }), null);
  assert.equal(pourquoiMoinsQueLeTicket({ ...plein, nature: "hotel", tvaTicket: null, tvaDeductible: "0" }), null);
});

// **Son ticket Uber Eats du 27 octobre 2026** : 18,90 € payés, aucune TVA
// écrite. La feuille montrait « 18,9 », le taux 20 d'office, la TVA vide, et le
// bouton restait éteint. Sa décision : un ticket sans TVA se note sans TVA,
// rien ne s'invente (ni 20 %, ni 10 %), et il ne se récupère pas.
cas("un ticket lu sans taux ni TVA s'ouvre sans rien inventer", () => {
  const s = saisieDepuisLaLecture({ totalTtc: 18.9, tauxTva: null, tvaDeductible: null });
  assert.deepEqual(s, { ttc: "18,90", taux: "", tva: "", tvaEcrite: false });
});

cas("un taux lu sans la TVA la fait calculer, et la TVA lue fait foi", () => {
  assert.deepEqual(saisieDepuisLaLecture({ totalTtc: 120, tauxTva: 20, tvaDeductible: null }), { ttc: "120,00", taux: "20", tva: "20,00", tvaEcrite: false });
  assert.deepEqual(saisieDepuisLaLecture({ totalTtc: 22, tauxTva: 10, tvaDeductible: 2 }), { ttc: "22,00", taux: "10", tva: "2,00", tvaEcrite: true });
  assert.equal(saisieDepuisLaLecture({ totalTtc: 22, tauxTva: 5.5, tvaDeductible: null }).taux, "5,5");
});

cas("un total sans TVA écrite se note à zéro de TVA ; sans total, rien ne se note", () => {
  assert.equal(tvaDuTicket("", 18.9), 0);
  assert.equal(tvaDuTicket("  ", 18.9), 0);
  assert.equal(tvaDuTicket("3,15", 18.9), 3.15);
  assert.equal(tvaDuTicket("", null), null, "un fournisseur seul n'est pas un achat");
  assert.equal(tvaDuTicket("abc", 18.9), null, "une TVA illisible n'est pas une absence de TVA");
});

cas("un repas perso sans TVA se note, et ne se récupère pas", () => {
  const r = recuperation({ ...base, nature: "repas", repas: "perso", totalTtc: 18.9, tauxTva: null, tvaTicket: 0 });
  assert.deepEqual(r, { tvaRecuperee: 0, manques: [] });
});

cas("sans lecture, la feuille s'ouvre vide, au taux de 20", () => {
  assert.deepEqual(saisieDepuisLaLecture(null), { ttc: "", taux: "20", tva: "", tvaEcrite: false });
});

cas("autoliquidée : 20 % du hors taxe, dus et déduits ; en franchise, dus et pas déduits", () => {
  assert.deepEqual(achatAutoliquide({ baseHt: 2400, taux: 20, franchise: false }), { tvaAutoliquidee: 480, tvaRecuperee: 480 });
  assert.deepEqual(achatAutoliquide({ baseHt: 2400, taux: 20, franchise: true }), { tvaAutoliquidee: 480, tvaRecuperee: 0 });
  assert.equal(tvaAutoliquidee(2400, 5.5), 132);
  assert.equal(tvaAutoliquidee(1234.56, 20), 246.91);
  assert.equal(achatAutoliquide({ baseHt: null, taux: 20, franchise: false }), null, "sans hors taxe, rien ne se calcule");
  assert.equal(achatAutoliquide({ baseHt: 0, taux: 20, franchise: false }), null);
});

cas("le même fournisseur se reconnaît, quelle que soit sa casse", () => {
  assert.equal(nomDeFournisseur("  Terrassement   Martin "), nomDeFournisseur("TERRASSEMENT MARTIN"));
  assert.equal(nomDeFournisseur("Élagage Sàrl"), "ELAGAGE SARL");
});

cas("les cases de la déclaration : base en A2, taxe sur la ligne de son taux, déduite en 20 ; en franchise, rien", () => {
  assert.deepEqual(casesDeLaDeclaration([20], false), { base: "A2", taxe: ["08"], deduction: "20" });
  assert.deepEqual(casesDeLaDeclaration([5.5], false), { base: "A2", taxe: ["09"], deduction: "20" });
  assert.deepEqual(casesDeLaDeclaration([5.5, 20, 20], false), { base: "A2", taxe: ["08", "09"], deduction: "20" });
  assert.equal(casesDeLaDeclaration([20], true), null, "en franchise, l'écran ne doit rien affirmer");
  assert.equal(casesDeLaDeclaration([], false), null);
  assert.equal(casesDeLaDeclaration([10], false), null, "10 % n'est pas un taux d'autoliquidation : aucune case inventée");
});

// **Un taux de « 1000 » se refuse en le disant** (le défaut relevé le
// 19 décembre 2026) : sa borne était celle d'un montant, le bouton s'allumait,
// et l'écriture tombait en erreur sur `taux_tva`, un numeric(5, 2).
cas("un taux au-dessus de 100 % se refuse, sous la case comme au serveur", () => {
  assert.equal(refusDuTicket({ ttc: "120", taux: "1000", tva: "" }), "« 1000 » est trop grand.");
  assert.equal(refusDuTicket({ ttc: "120", taux: "100,01", tva: "" }), "« 100,01 » est trop grand.");
  assert.equal(refusDuTicket({ ttc: "120", taux: "100", tva: "" }), null);
  assert.equal(refusDuTicket({ ttc: "120", taux: "20 %", tva: "" }), null, "« 20 % » se lit toujours");
  // Le total garde la borne d'un montant : 1 000 € se paient.
  assert.equal(refusDuTicket({ ttc: "1000", taux: "20", tva: "" }), null);
});

// **Plusieurs pièces se nomment comme elles sont** (la revue du 21 décembre
// 2026) : une facture parmi les candidates d'une ligne ne se dit plus « ticket ».
cas("plusieurs pièces : tickets, factures, ou pièces quand elles se mêlent, et leur genre", () => {
  const ticket = { facture: false };
  const facture = { facture: true };
  assert.deepEqual(motDesPieces([ticket, ticket]), { mot: "ticket", feminin: false });
  assert.deepEqual(motDesPieces([facture]), { mot: "facture", feminin: true });
  assert.deepEqual(motDesPieces([ticket, facture]), { mot: "pièce", feminin: true });
});

console.log(`\n${echecs === 0 ? "✅" : "❌"} TVA d'un achat — ${echecs} échec(s).`);
if (echecs > 0) process.exit(1);
