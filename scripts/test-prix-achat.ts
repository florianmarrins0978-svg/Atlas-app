import assert from "node:assert/strict";
import {
  ceQuiLaTrouve,
  dateesAMontrer,
  initialesDeLaSociete,
  ligneDeMarge,
  lireAdresseMail,
  lireMarge,
  lireTelephone,
  lireMorceauDeMessage,
  achatRetenuEnMots,
  ceQueLAchatLaisse,
  REFERENCE_AU_PLUS,
  referenceDuPrix,
  margeEnPourcent,
  prixDAchatEnMots,
  phraseDeLaMargePropre,
  prixAchatCorrespondant,
  prixAchatsProposes,
  prixDepuisAchat,
  quantiteDictee,
  resumeDeLaSociete,
  societesAMontrer,
  prixDUneLigneDictee,
  type PrixAchatCandidat,
  prixAvantApresRetrait,
  prixBarre,
  prixEncoreLa,
  prixQuiRevient,
  prixQuiTientSaPlace,
  type MaillonDePrix,
  tvaDeLaSource,
  ceQuIlPaieraEnMots,
  prixDonneTtc,
  pastilleDeTva,
  coutDAchat,
  coutEnMots,
  montantDAchat,
  montantQuIlDit,
  tauxDAchat,
  TAUX_D_ACHAT,
  tvaDuPrixEnMots,
  ceQuiManqueEnMots,
  nomDeLaSociete,
} from "../src/lib/prix-achat";
import { ttcAuTaux } from "../src/lib/reduction-devis";
import { enAchat } from "./_en-achat";
import { montantLu } from "../src/lib/import-tarifs";

// Ses règles du 18 et du 19 octobre 2026 (`src/lib/prix-achat.ts`), avec ses
// chiffres à lui : le sac de ciment acheté 8 €, sa marge de 30 % (le
// coefficient 1,30 en base). La marge se tape en pour cent depuis sa planche B
// du 20 novembre 2026 (`appli/sans-marge-sur-les-pieces.html`).

let passed = 0;
let failed = 0;
function test(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`✅ ${nom}`);
    passed++;
  } catch (err) {
    console.error(`❌ ${nom}\n   ${err instanceof Error ? err.message : err}`);
    failed++;
  }
}

const ciment = enAchat({
  id: "1",
  nom: "Sac de ciment",
  reference: null,
  unite: "sac",
  prixHt: "8.00",
  tauxTva: "20.00",
  releveLe: "12/10/2026",
  societeNom: "Point P",
  rubrique: "fournisseur",
  margePropre: null,
});

test("la marge se tape en pour cent : 30 fait 30 %, 0 fait sans marge, vide reste à donner", () => {
  assert.deepEqual(lireMarge("30"), { ok: true, marge: "1.30" });
  assert.deepEqual(lireMarge("30 %"), { ok: true, marge: "1.30" });
  assert.deepEqual(lireMarge(" 5 "), { ok: true, marge: "1.05" });
  // Sa demande du 20 novembre 2026 : un artisan qui ne prend pas de marge doit
  // pouvoir le dire. 0 % vend au prix du fournisseur.
  assert.deepEqual(lireMarge("0"), { ok: true, marge: "1.00" });
  assert.deepEqual(lireMarge("200"), { ok: true, marge: "3.00" });
  // Vide n'est PAS « sans marge » : un oubli vendrait au prix d'achat sans rien dire.
  assert.deepEqual(lireMarge(""), { ok: true, marge: null });
});

test("une marge qui ne se lit pas en pour cent est refusée, avec ce qu'il faut taper", () => {
  const conseil = { ok: false, raison: "Tapez la marge en pour cent : 30 pour 30 %." };
  // L'ancien coefficient, tapé par habitude : refusé, pas lu 1 %.
  assert.deepEqual(lireMarge("1,30"), conseil);
  assert.deepEqual(lireMarge("12,5"), conseil);
  assert.deepEqual(lireMarge("abc"), conseil);
  assert.deepEqual(lireMarge("-10"), conseil);
  assert.deepEqual(lireMarge("250"), { ok: false, raison: "Au-delà de 200 %, vérifiez le chiffre." });
});

test("le coefficient en base s'écrit en pour cent dans la case", () => {
  assert.equal(margeEnPourcent("1.30"), "30");
  assert.equal(margeEnPourcent("1.00"), "0");
  assert.equal(margeEnPourcent("3.00"), "200");
  assert.equal(margeEnPourcent(null), "");
});

test("la marge propre d'une société passe avant la générale, et se dit en pour cent", () => {
  assert.equal(ligneDeMarge(null, null), "Marge à donner");
  assert.equal(ligneDeMarge(null, "1.30"), "Marge 30 %");
  assert.equal(ligneDeMarge("1.50", "1.30"), "Marge 50 %, la sienne");
  assert.equal(ligneDeMarge(null, "1.00"), "Sans marge");
  assert.equal(ligneDeMarge("1.00", "1.30"), "Sans marge, la sienne");
  assert.equal(phraseDeLaMargePropre(null, "1.30"), "Votre marge générale, 30 %. Tapez-en une autre pour lui seul.");
  assert.equal(phraseDeLaMargePropre(null, "1.00"), "Votre marge générale, sans marge. Tapez-en une autre pour lui seul.");
  assert.equal(phraseDeLaMargePropre("1.50", "1.30"), "La sienne. Videz la case pour reprendre la marge générale (30 %).");
  assert.equal(phraseDeLaMargePropre(null, null), "Pas encore donnée.");
});

test("3 sacs de ciment : 8 € × 3 × 1,30 = 31,20 €, et la source le dit", () => {
  const c = prixAchatCorrespondant("Il me faut 3 sacs de ciment", [ciment]);
  assert.equal(c?.id, "1");
  const p = prixDepuisAchat(c!, quantiteDictee("3 sacs de ciment"), { materiel: "1.30", mainOeuvre: null });
  assert.equal(p.venteHt, "31.20");
  assert.equal(p.source, "Acheté 24,00 € chez Point P le 12/10/2026, plus 30 %, votre marge sur le matériel.");
  const sans = prixDepuisAchat(c!, 3, { materiel: "1.00", mainOeuvre: null });
  assert.equal(sans.venteHt, "24.00");
  assert.equal(sans.source, "Acheté 24,00 € chez Point P le 12/10/2026, sans marge.");
});

test("sans marge, aucun prix : la ligne reste à chiffrer, jamais zéro", () => {
  const p = prixDepuisAchat(ciment, 1, { materiel: null, mainOeuvre: null });
  assert.equal(p.venteHt, null);
  assert.match(p.source, /Donnez votre marge sur le matériel\.$/);
});

test("la main d'œuvre d'un partenaire prend la marge main d'œuvre, ou la sienne", () => {
  const pose = enAchat({ ...ciment, id: "2", nom: "Pose de clôture", unite: "m", prixHt: "10.00", societeNom: "Pilou", rubrique: "partenaire" as const });
  assert.equal(prixDepuisAchat(pose, 2, { materiel: "2.00", mainOeuvre: "1.20" }).venteHt, "24.00");
  const sienne = prixDepuisAchat({ ...pose, margePropre: "1.50" }, 2, { materiel: null, mainOeuvre: "1.20" });
  assert.equal(sienne.venteHt, "30.00");
  assert.equal(sienne.source, "Main d’œuvre de Pilou : 20,00 € le 12/10/2026, plus 50 %, sa marge à part.");
});

test("aucun mot en commun : aucun prix ; à égalité, le moins cher", () => {
  assert.equal(prixAchatCorrespondant("Tonte de pelouse", [ciment]), null);
  const autre = enAchat({ ...ciment, id: "3", prixHt: "7.50", societeNom: "Gedimat" });
  assert.equal(prixAchatCorrespondant("2 sacs de ciment", [ciment, autre])?.id, "3");
});

test("sur un devis tapé à la main, tous les prix qui répondent, le moins cher d'abord", () => {
  // Sa demande du 20 novembre 2026 (`appli/le-prix-d-une-piece.html`) : sous
  // « Sac de terreau », ses prix chez chaque fournisseur, et il choisit. La
  // même règle que le devis dicté, qui ne garde que le premier.
  const val = enAchat({ ...ciment, id: "t1", nom: "Terreau horticole 50 L", prixHt: "9.80", societeNom: "Pépinières du Val" });
  const garnier = enAchat({ ...ciment, id: "t2", nom: "Terreau universel 40 L", prixHt: "8.90", societeNom: "Matériaux Garnier" });
  const tous = [ciment, val, garnier];
  assert.deepEqual(prixAchatsProposes("Sac de terreau", tous).map((c) => c.id), ["t2", "t1"]);
  assert.equal(prixAchatCorrespondant("Sac de terreau", tous)?.id, "t2");
  // « sac » dit l'emballage, pas ce qu'on achète : il ne rapproche pas le
  // terreau du ciment. Le devis dicté prenait le ciment, le moins cher des trois.
  assert.equal(prixAchatCorrespondant("Il me faut 2 sacs de terreau", tous)?.id, "t2");
  assert.equal(prixAchatCorrespondant("3 sacs de ciment", tous)?.id, "1");
  assert.deepEqual(prixAchatsProposes("Tonte de pelouse", tous), []);
  assert.deepEqual(prixAchatsProposes("", tous), []);
});

test("la ligne doit dire ce qu'on achète : un mot du nom qui n'est pas l'article ne suffit pas", () => {
  // Sa capture du 28 décembre 2026 : sous l'élagage de son chêne, « Bois coupé
  // en 50 cm » recevait ses sapins « NORDMAN COUPE » par le seul « coupé ».
  const sapin = { ...ciment, id: "n1", nom: "NORDMAN COUPE 150/175", prixHt: "21.00", societeNom: "GAEC de la FONTAINE" };
  const grand = { ...sapin, id: "n2", nom: "NORDMAN COUPE 200/250", prixHt: "27.30" };
  const chene = "Chêne face à la maison :\nRéduction de la hauteur\nBois coupé en 50 cm, broyage des branches sur place.";
  assert.deepEqual(prixAchatsProposes(chene, [sapin, grand]), []);
  assert.deepEqual(prixAchatsProposes("Plantation de Nordman\nPlants en conteneur 250.", [sapin, grand]).map((c) => c.id), ["n1", "n2"]);
  // Le fournisseur seul ne dit pas l'article non plus.
  assert.deepEqual(prixAchatsProposes("Nettoyage de la fontaine", [sapin]), []);
});

test("un article au pluriel en x se trouve au singulier, et l'inverse", () => {
  // Sa question du 28 décembre 2026 : un article neuf chez le fournisseur.
  // « copeau » ne trouvait pas « Copeaux de bois » : seul le s tombait.
  const copeaux = { ...ciment, id: "c1", nom: "Copeaux de bois", prixHt: "40.00" };
  const tuyau = { ...ciment, id: "u1", nom: "Tuyau goutte à goutte", prixHt: "1.20" };
  assert.deepEqual(prixAchatsProposes("Pose de copeau au pied", [copeaux]).map((c) => c.id), ["c1"]);
  assert.deepEqual(prixAchatsProposes("Pose de tuyaux", [tuyau]).map((c) => c.id), ["u1"]);
  // « cheveux », « bijoux » : la règle ne touche que -aux et -eux.
  assert.deepEqual(prixAchatsProposes("Paillage", [copeaux]), []);
});

test("un prix d'achat se dit comme il le paie, et le fournisseur reste écrit sous la ligne", () => {
  const sp = (t: string) => t.replace(/[\u00a0\u202f]/g, " ");
  assert.equal(sp(prixDAchatEnMots({ prixHt: "8.90", unite: "sac" })), "8,90 € HT le sac");
  assert.equal(sp(prixDAchatEnMots({ prixHt: "12", unite: "pièce" })), "12,00 € HT la pièce");
  assert.equal(sp(prixDAchatEnMots({ prixHt: "52", unite: "palette" })), "52,00 € HT la palette");
  assert.equal(sp(prixDAchatEnMots({ prixHt: "1250", unite: "m³" })), "1 250,00 € HT le m³");
  assert.equal(
    sp(achatRetenuEnMots({ societeNom: "Matériaux Garnier", cout: { montant: "8.90", taxe: "HT" }, unite: "sac" })),
    "Matériaux Garnier, 8,90 € HT le sac"
  );
});

test("un téléphone de fournisseur : des chiffres, jamais une phrase", () => {
  assert.deepEqual(lireTelephone("04 75 12 34 56"), { ok: true, telephone: "04 75 12 34 56" });
  assert.deepEqual(lireTelephone(" +33 (0)4.75.12.34.56 "), { ok: true, telephone: "+33 (0)4.75.12.34.56" });
  assert.deepEqual(lireTelephone(""), { ok: true, telephone: null });
  assert.equal(lireTelephone("appelez-nous").ok, false);
  assert.equal(lireTelephone("12").ok, false);
});

test("la quantité dictée : en chiffres ou en lettres, sinon une", () => {
  assert.equal(quantiteDictee("3 sacs"), 3);
  assert.equal(quantiteDictee("deux sacs"), 2);
  // « quatre sacs » comptait UN sac : seuls « deux » et « trois » se lisaient
  // (19 décembre 2026).
  assert.equal(quantiteDictee("quatre sacs de ciment"), 4);
  assert.equal(quantiteDictee("dix sacs"), 10);
  assert.equal(quantiteDictee("vingt-cinq sacs"), 25);
  assert.equal(quantiteDictee("du ciment"), 1);
  assert.equal(quantiteDictee("2,5 m³ de terre"), 2.5);
});

test("les sociétés se rangent de A à Z et se trouvent aussi par ce qu'elles portent", () => {
  const liste = [
    { nom: "Point P", contenu: ["Sac de ciment"] },
    { nom: "Aqua Plus", contenu: ["Turbine 3504", "Plan d'arrosage Durand"] },
    { nom: "France Bonhomme", contenu: [] },
  ];
  assert.deepEqual(societesAMontrer(liste, "").map((s) => s.nom), ["Aqua Plus", "France Bonhomme", "Point P"]);
  assert.deepEqual(societesAMontrer(liste, "durand").map((s) => s.nom), ["Aqua Plus"]);
  assert.deepEqual(ceQuiLaTrouve(liste[1], "durand"), ["Plan d'arrosage Durand"]);
  assert.deepEqual(ceQuiLaTrouve(liste[1], "aqua"), []);
});

test("les devis reçus suivent le mois choisi, sauf pendant une recherche", () => {
  const devis = [
    { nom: "Haie Durand", jour: "2026-10-12" },
    { nom: "Clôture Martin", jour: "2026-09-03" },
  ];
  assert.deepEqual(dateesAMontrer(devis, { saisie: "", periode: "2026-10" }).map((d) => d.nom), ["Haie Durand"]);
  assert.deepEqual(dateesAMontrer(devis, { saisie: "", periode: "2026-09-03" }).map((d) => d.nom), ["Clôture Martin"]);
  assert.deepEqual(dateesAMontrer(devis, { saisie: "martin", periode: "2026-10" }).map((d) => d.nom), ["Clôture Martin"]);
});

test("le résumé d'une société s'accorde", () => {
  assert.equal(resumeDeLaSociete({ prix: 0, devis: 0, demandes: 0 }), "0 prix, 0 devis reçu, 0 demande");
  assert.equal(resumeDeLaSociete({ prix: 2, devis: 2, demandes: 3 }), "2 prix, 2 devis reçus, 3 demandes");
});

test("son prix de vente passe TOUJOURS avant l'achat × marge (« le A »)", () => {
  const vente = { tarifId: "t", intitule: "Sac de ciment", prix: "12.00", unite: "sac" };
  const marges = { materiel: "1.30", mainOeuvre: null };
  const p = prixDUneLigneDictee("3 sacs de ciment", 3, { tarifs: [vente], achats: [ciment], marges });
  assert.equal(p.origine, "vente");
  assert.equal(p.montant, "36.00");
  const a = prixDUneLigneDictee("3 sacs de ciment", 3, { tarifs: [], achats: [ciment], marges });
  assert.equal(a.origine, "achat");
  assert.equal(a.montant, "31.20");
  assert.equal(a.prixUnitaire, "10.40");
  const r = prixDUneLigneDictee("Tonte", 1, { tarifs: [], achats: [ciment], marges });
  assert.equal(r.origine, "a_chiffrer");
  assert.equal(r.montant, null);
});

test("une ligne dictée chiffrée par un achat garde son fournisseur, pour lui seul (sa planche 2 du 19 novembre 2026)", () => {
  const marges = { materiel: "1.30", mainOeuvre: null };
  const a = prixDUneLigneDictee("3 sacs de ciment", 3, { tarifs: [], achats: [ciment], marges });
  assert.equal(a.achatRetenu?.replace(/\s/g, " "), "Point P, 8,00 € HT le sac");
  // Son prix de vente ne vient d'aucun fournisseur ; une ligne à chiffrer non plus.
  const vente = prixDUneLigneDictee("3 sacs de ciment", 3, { tarifs: [{ tarifId: "t", intitule: "Sac de ciment", prix: "12.00", unite: "sac" }], achats: [ciment], marges });
  assert.equal(vente.achatRetenu, undefined);
  const sansMarge = prixDUneLigneDictee("3 sacs de ciment", 3, { tarifs: [], achats: [ciment], marges: { materiel: null, mainOeuvre: null } });
  assert.equal(sansMarge.origine, "a_chiffrer");
  assert.equal(sansMarge.achatRetenu, undefined);
});

test("« 3 sacs de ciment » retrouve son tarif « Sac de ciment » comme il retrouve l'achat", () => {
  const vente = { tarifId: "t", intitule: "Sac de ciment", prix: "12.00", unite: "sac" };
  const autre = { tarifId: "u", intitule: "Tonte de pelouse", prix: "40.00", unite: null };
  const p = prixDUneLigneDictee("3 sacs de ciment", 3, { tarifs: [autre, vente], achats: [ciment], marges: { materiel: "1.30", mainOeuvre: null } });
  assert.equal(p.origine, "vente");
  assert.equal(p.montant, "36.00");
});

test("deux de ses tarifs qui répondent ne laissent pas passer un prix d'achat devant eux", () => {
  const t = (intitule: string) => ({ tarifId: intitule, intitule, prix: "12.00", unite: "sac" });
  // Ni l'un ni l'autre n'est nommé en entier par la ligne. (« Ciment » face à
  // « Ciment colle » ne l'est plus depuis le 15 décembre 2026 : la ligne nomme
  // « Ciment », et c'est lui qu'elle prend, `tarifsLesPlusPrecis`.)
  const p = prixDUneLigneDictee("ciment", 1, { tarifs: [t("Ciment gris"), t("Ciment blanc")], achats: [ciment], marges: { materiel: "1.30", mainOeuvre: null } });
  assert.equal(p.origine, "a_chiffrer");
  assert.equal(p.montant, null);
  const nomme = prixDUneLigneDictee("ciment", 1, { tarifs: [t("Ciment"), t("Ciment colle")], achats: [ciment], marges: { materiel: "1.30", mainOeuvre: null } });
  assert.equal(nomme.tarif?.intitule, "Ciment");
});

test("l'adresse d'un fournisseur : vide ou juste, jamais une phrase", () => {
  assert.deepEqual(lireAdresseMail("  "), { ok: true, email: null });
  assert.deepEqual(lireAdresseMail(" commande@aquaplus.fr "), { ok: true, email: "commande@aquaplus.fr" });
  assert.equal(lireAdresseMail("aqua plus").ok, false);
  assert.equal(lireAdresseMail("commande@aqua plus.fr").ok, false);
  assert.equal(lireAdresseMail("a@b@c").ok, false);
});

test("le début et la fin de son message : vides, celui d'office reprend", () => {
  assert.equal(lireMorceauDeMessage("  \n "), null);
  assert.equal(lireMorceauDeMessage("Bonjour Julien,\r\n\r\nVoici ma commande :"), "Bonjour Julien,\n\nVoici ma commande :");
  assert.equal(lireMorceauDeMessage("x".repeat(3000))?.length, 2000);
});

test("le rond d'une société porte les lettres de ses mots à majuscule, jamais rien", () => {
  assert.equal(initialesDeLaSociete("Jardinerie du Centre"), "JC");
  assert.equal(initialesDeLaSociete("Matériaux Martin"), "MM");
  assert.equal(initialesDeLaSociete("Pilou"), "P");
  assert.equal(initialesDeLaSociete("Écorces et Bois"), "ÉB");
  assert.equal(initialesDeLaSociete("pépinière rivière"), "PR");
  assert.equal(initialesDeLaSociete("   "), "?");
});

test("un prix tapé à la main se lit comme un prix lu sur un devis : zéro refusé, « 8 € » lu", () => {
  // Sa fiche du 16 décembre 2026 : le prix tapé passait par une autre règle
  // que le prix lu (`lirePrixHt`, supprimée). Elle prenait 0,00 €, que le
  // chiffrage aurait proposé comme le moins cher, et refusait « 8 € ». Le prix
  // tapé passe désormais par `montantLu` (`ajouterPrixAction`).
  assert.equal(montantLu("0"), null);
  assert.equal(montantLu("0,00"), null);
  assert.equal(montantLu("8 €"), "8.00");
  assert.equal(montantLu("8,90 € HT"), "8.90");
  assert.equal(montantLu("0,125"), "0.13");
  assert.equal(montantLu("sur devis"), null);
});

test("le prix qui tient la place d'un autre : lui-même, celui qui l'a remplacé, ou celui qu'un devis retiré a rendu", () => {
  const m = (id: string, retire: boolean, remplaceId: string | null): [string, MaillonDePrix] => [id, { id, prixHt: "1.00", retire, remplaceId, devisRetire: false }];
  // tapé → augmenté → touché ; un devis retiré a rendu « rendu » après « parti ».
  const maillons = new Map([
    m("tape", true, null),
    m("augmente", true, "tape"),
    m("touche", false, "augmente"),
    m("rendu", false, null),
    m("parti", true, "rendu"),
    m("a-la-main", true, null),
    m("seul", false, null),
  ]);
  assert.equal(prixQuiTientSaPlace("seul", maillons), "seul");
  assert.equal(prixQuiTientSaPlace("tape", maillons), "touche", "le remplaçant du remplaçant n'est pas trouvé");
  assert.equal(prixQuiTientSaPlace("augmente", maillons), "touche");
  assert.equal(prixQuiTientSaPlace("parti", maillons), "rendu", "le prix rendu par le devis retiré n'est pas trouvé");
  assert.equal(prixQuiTientSaPlace("a-la-main", maillons), null, "un prix retiré à la main a trouvé un remplaçant");
  assert.equal(prixQuiTientSaPlace("inconnu", maillons), null);
  // Une trace vers un prix d'une autre société (absent de la chaîne) ne mène nulle part.
  assert.equal(prixQuiTientSaPlace("orphelin", new Map([m("orphelin", true, "ailleurs")])), null);
});

test("la TVA se dit sur la source, la pastille et ce qu'il paiera", () => {
  const norm = (t: string) => t.replace(/[\u00a0\u202f]/g, " ");
  assert.equal(tvaDeLaSource("5.50"), ", TVA 5,5 %");
  assert.equal(tvaDeLaSource("20.00"), ", TVA 20 %");
  assert.equal(tvaDeLaSource("0.00"), "", "« sans TVA » se dit déjà sous le prix");
  assert.equal(tvaDeLaSource(null), "");
  assert.deepEqual(TAUX_D_ACHAT.map(pastilleDeTva), ["5,5 %", "10 %", "20 %", "Sans TVA"]);
  assert.equal(norm(ceQuIlPaieraEnMots("18.00", "5.50", null)), "Vous payez 18,99 € TTC, TVA 5,5 % comprise.");
  assert.equal(norm(ceQuIlPaieraEnMots("24.00", "0.00", null)), "Sans TVA : vous payez 24,00 €.");
  assert.equal(ceQuIlPaieraEnMots("24.00", null, null), "Sa TVA, imprimée sur la facture : un toucher.");
  assert.equal(ceQuIlPaieraEnMots(null, "10.00", null), "", "une case vide a annoncé un montant");
});

test("le prix d'une étiquette touché : la case hors taxes, et le TTC de l'étiquette dit tel quel (« Il faut la A »)", () => {
  const norm = (t: string) => t.replace(/[\u00a0\u202f]/g, " ");
  // Sa capture : 35,90 € TTC, à 10 %.
  assert.deepEqual(prixDonneTtc("35.90", "10.00"), { prixHt: "32.64", prixTtc: "35.90" });
  assert.equal(norm(ceQuIlPaieraEnMots("32.64", "10.00", "35.90")), "Vous payez 35,90 € TTC, TVA 10 % comprise.");
  // Le TTC qu'aucun hors taxes au centime ne redonne : 9,55 € HT ferait 10,51 €.
  assert.deepEqual(prixDonneTtc("10.50", "10.00"), { prixHt: "9.55", prixTtc: "10.50" });
  assert.equal(norm(ceQuIlPaieraEnMots("9.55", "10.00", null)), "Vous payez 10,51 € TTC, TVA 10 % comprise.", "le chemin d'avant, qui manque d'un centime");
  assert.equal(norm(ceQuIlPaieraEnMots("9.55", "10.00", "10.50")), "Vous payez 10,50 € TTC, TVA 10 % comprise.");
  // Sans TVA, le hors taxes est le TTC.
  assert.deepEqual(prixDonneTtc("35.90", "0.00"), { prixHt: "35.90", prixTtc: "35.90" });
  // Pris sans TVA touchée : il attend sa TVA.
  assert.equal(ceQuIlPaieraEnMots(null, null, "35.90"), "Sa TVA, et le prix de l’étiquette se pose hors taxes : un toucher.");
});

test("le hors taxes tiré d'un TTC tombe au centime, la moitié vers le haut, à chaque centime de 0,01 à 200 €", () => {
  // TTC × 100 / (100 + taux), au centime, la moitié vers le haut : le calcul
  // que `round()` de Postgres refait (la relecture de `test-gestes-des-prix-db.ts`,
  // et la contrainte qui viendra, `TODO.md`). Calculé ici en centimes entiers.
  for (const taux of TAUX_D_ACHAT) {
    const t100 = Math.round(Number(taux) * 100);
    for (let c = 1; c <= 20000; c++) {
      const attendu = Math.floor((c * 10000 * 2 + (10000 + t100)) / (2 * (10000 + t100)));
      const ttc = (c / 100).toFixed(2);
      assert.equal(prixDonneTtc(ttc, taux).prixHt, (attendu / 100).toFixed(2), `${ttc} € à ${taux} %`);
    }
  }
});

test("un prix d'achat laisse sur sa ligne le fournisseur en mots et la référence de l'article, nettoyée (migration 0277)", () => {
  const c = { societeNom: "Matériaux Garnier", cout: { montant: "8.90", taxe: "HT" as const }, unite: "sac" };
  assert.deepEqual(ceQueLAchatLaisse({ ...c, reference: " TER50 " }), { achatRetenu: achatRetenuEnMots(c), reference: "TER50" });
  assert.equal(ceQueLAchatLaisse({ ...c, reference: null }).reference, null);
  assert.equal(ceQueLAchatLaisse({ ...c, reference: "   " }).reference, null, "une référence vide ne s'imprime pas");
  assert.equal(ceQueLAchatLaisse({ ...c, reference: "R".repeat(REFERENCE_AU_PLUS) }).reference, "R".repeat(REFERENCE_AU_PLUS));
  assert.equal(ceQueLAchatLaisse({ ...c, reference: "R".repeat(REFERENCE_AU_PLUS + 1) }).reference, "R".repeat(REFERENCE_AU_PLUS), "plus longue que la case de la base, elle ne tiendrait pas en base");
  // La même règle que la référence d'un prix fournisseur, lu ou tapé : une seule borne.
  assert.equal(ceQueLAchatLaisse({ ...c, reference: "  CL  25R " }).reference, referenceDuPrix("  CL  25R "));
});

test("une ligne dictée chiffrée par un prix d'achat porte sa référence ; par un tarif, aucune", () => {
  const achats = [{ ...ciment, reference: "CIM35" }];
  const marges = { materiel: "1.30", mainOeuvre: null };
  const p = prixDUneLigneDictee("3 sacs de ciment", 3, { tarifs: [], achats, marges });
  assert.equal(p.origine, "achat");
  assert.equal(p.reference, "CIM35");
  const vente = prixDUneLigneDictee("3 sacs de ciment", 3, { tarifs: [{ tarifId: "t", intitule: "Sac de ciment", prix: "12.00", unite: "sac" }], achats, marges });
  assert.equal(vente.origine, "vente");
  assert.equal(vente.reference, undefined);
});

test("un devis retiré rend le prix qu'il avait remplacé, en passant ceux des devis retirés", () => {
  const m = (id: string, retire: boolean, remplaceId: string | null, devisRetire: boolean, prixHt = "1.00"): [string, MaillonDePrix] => [
    id,
    { id, prixHt, retire, remplaceId, devisRetire },
  ];
  const maillons = new Map([
    m("tape", true, null, false), // tapé, puis remplacé par l'étiquette
    m("moreau", true, null, false), // lu sur un devis en place, puis remplacé
    m("ancien-retire", true, "moreau", true), // d'un devis retiré plus tôt
    m("meme-devis", true, null, true), // première ligne du devis qu'on retire
    m("en-place", false, null, false), // jamais remplacé : il n'a rien à rendre
  ]);
  assert.equal(prixQuiRevient("tape", maillons), "tape");
  assert.equal(prixQuiRevient("ancien-retire", maillons), "moreau", "le prix d'un devis déjà retiré est revenu");
  assert.equal(prixQuiRevient("meme-devis", maillons), null, "la première lecture du même devis est revenue");
  assert.equal(prixQuiRevient("en-place", maillons), null, "un prix en place revient une seconde fois");
  assert.equal(prixQuiRevient(null, maillons), null, "un remplacement sans trace a rendu un prix deviné");
  assert.equal(prixQuiRevient("inconnu", maillons), null);
  const boucle = new Map([m("a", true, "b", true), m("b", true, "a", true)]);
  assert.equal(prixQuiRevient("a", boucle), null, "une boucle ne s'arrête pas");
});

test("le prix barré d'un prix plus récent perd le montant du devis retiré", () => {
  const m = (id: string, prixHt: string, remplaceId: string | null, devisRetire: boolean): [string, MaillonDePrix] => [
    id,
    { id, prixHt, retire: true, remplaceId, devisRetire },
  ];
  const maillons = new Map([m("moreau", "5.00", null, false), m("etiquette", "5.50", "moreau", true), m("seul", "7.00", null, true)]);
  assert.equal(prixAvantApresRetrait({ prixHt: "6.00", remplaceId: "etiquette" }, maillons), "5.00", "le montant du devis retiré reste barré");
  assert.equal(prixAvantApresRetrait({ prixHt: "5.00", remplaceId: "etiquette" }, maillons), null, "un prix barré égal au prix se montre");
  assert.equal(prixAvantApresRetrait({ prixHt: "6.00", remplaceId: "seul" }, maillons), null, "un prix barré sans prix d'avant reste");
  assert.equal(prixBarre("12.00", "14.00"), "12.00");
  assert.equal(prixBarre("14.00", "14.00"), null);
});

test("un prix lu sur un devis qu'on retire quitte l'écran avec lui", () => {
  const retires = new Set(["prix-retire", "devis-retire"]);
  const estRetire = (id: string) => retires.has(id);
  assert.equal(prixEncoreLa({ id: "tape", devisRecuId: null }, estRetire, estRetire), true);
  assert.equal(prixEncoreLa({ id: "prix-retire", devisRecuId: null }, estRetire, estRetire), false);
  assert.equal(prixEncoreLa({ id: "lu", devisRecuId: "devis-retire" }, () => false, estRetire), false, "le prix d'un devis qu'on retire reste à l'écran");
  assert.equal(prixEncoreLa({ id: "lu", devisRecuId: "devis-garde" }, () => false, estRetire), true);
});


// ── La TVA d'un prix d'achat : sa question du 28 décembre 2026 ──────────────
// *« il faut noter prendre le prix ttc lappli prend le prix ht »*. Ses chiffres :
// son devis de sapins (5,5 %), ses bûches (20 %), le photinia d'une étiquette
// (aucun taux imprimé). Sa réponse « La À » : en franchise, un prix dont la TVA
// n'est pas connue laisse la ligne de son devis à chiffrer.

const sp = (t: string) => t.replace(/[\u00a0\u202f]/g, " ");

test("le TTC d'un hors taxes, au centime : les chiffres de sa planche", () => {
  assert.equal(ttcAuTaux("18.00", "5.50").toFixed(2), "18.99");
  assert.equal(ttcAuTaux("26.00", "5.50").toFixed(2), "27.43");
  assert.equal(ttcAuTaux("2.50", "20.00").toFixed(2), "3.00");
  assert.equal(ttcAuTaux("24.00", "10.00").toFixed(2), "26.40");
  assert.equal(ttcAuTaux("24.00", "0.00").toFixed(2), "24.00");
});

test("ses taux d'achat : 5,5, 10 et 20 %, puis sans TVA ; tout autre ne se garde pas", () => {
  assert.deepEqual([...TAUX_D_ACHAT], ["5.50", "10.00", "20.00", "0.00"]);
  assert.equal(tauxDAchat("5,5"), "5.50");
  assert.equal(tauxDAchat("5.5 %"), "5.50");
  assert.equal(tauxDAchat("20%"), "20.00");
  assert.equal(tauxDAchat(10), "10.00");
  assert.equal(tauxDAchat("0"), "0.00");
  // Un « 55 » lu pour « 5,5 », un ancien 19,6 : rien ne se garde, il le donne.
  assert.equal(tauxDAchat("55"), null);
  assert.equal(tauxDAchat("19,6"), null);
  assert.equal(tauxDAchat("200"), null);
  assert.equal(tauxDAchat(""), null);
  assert.equal(tauxDAchat(null), null);
  assert.equal(tauxDAchat("vingt"), null);
});

test("ce que l'achat coûte : le hors taxes s'il récupère la TVA, le TTC en franchise", () => {
  const sapin = { prixHt: "18.00", tauxTva: "5.50", prixTtc: null };
  assert.deepEqual(coutDAchat(sapin, "assujettie"), { montant: "18.00", taxe: "HT" });
  assert.deepEqual(coutDAchat(sapin, "franchise"), { montant: "18.99", taxe: "TTC" });
  assert.deepEqual(coutDAchat({ prixHt: "24.00", tauxTva: "0.00", prixTtc: null }, "franchise"), { montant: "24.00", taxe: "sans TVA" });
  // Donné TTC (une étiquette) : en franchise il coûte ce TTC, au centime, même quand son hors taxes ne le redonne pas.
  const photinia = { ...prixDonneTtc("10.50", "10.00"), tauxTva: "10.00" };
  assert.deepEqual(coutDAchat(photinia, "franchise"), { montant: "10.50", taxe: "TTC" });
  assert.deepEqual(coutDAchat(photinia, "assujettie"), { montant: "9.55", taxe: "HT" });
});

test("en franchise, un prix sans TVA connue ne coûte rien de connu (« La À ») ; soumis, son hors taxes suffit", () => {
  const photinia = { prixHt: "24.00", tauxTva: null, prixTtc: null };
  assert.equal(coutDAchat(photinia, "franchise"), null);
  assert.deepEqual(coutDAchat(photinia, "assujettie"), { montant: "24.00", taxe: "HT" });
});

test("sous un prix de sa fiche : son TTC, sans TVA, ou la TVA à donner", () => {
  assert.equal(sp(tvaDuPrixEnMots({ prixHt: "18.00", tauxTva: "5.50", prixTtc: null })), "18,99 € TTC");
  assert.equal(sp(tvaDuPrixEnMots({ prixHt: "24.00", tauxTva: "0.00", prixTtc: null })), "sans TVA");
  assert.equal(tvaDuPrixEnMots({ prixHt: "24.00", tauxTva: null, prixTtc: null }), "TVA à donner");
  assert.equal(sp(tvaDuPrixEnMots({ prixHt: "9.55", tauxTva: "10.00", prixTtc: "10.50" })), "10,50 € TTC", "le TTC de l'étiquette, pas 10,51");
});

test("le coût d'un prix en mots, et ce qui manque pour chiffrer", () => {
  assert.equal(sp(coutEnMots({ montant: "18.99", taxe: "TTC" })), "18,99 € TTC");
  assert.equal(sp(coutEnMots({ montant: "8.00", taxe: "HT" })), "8,00 € HT");
  assert.equal(sp(coutEnMots({ montant: "24.00", taxe: "sans TVA" })), "24,00 € sans TVA");
  // Sa TVA à donner, en franchise : le hors taxes, pour ce qu'il est (une seule règle, `montantQuIlDit`).
  assert.deepEqual(montantQuIlDit({ prixHt: "8.00", cout: null }), { montant: "8.00", taxe: "HT" });
  assert.deepEqual(montantDAchat({ prixHt: "8.00", cout: null }), { montant: "8.00", apres: " HT" });
  assert.deepEqual(montantDAchat({ prixHt: "8.00", cout: { montant: "8.00", taxe: "HT" } }), { montant: "8.00", apres: "" });
  assert.deepEqual(montantDAchat({ prixHt: "8.00", cout: { montant: "9.60", taxe: "TTC" } }), { montant: "9.60", apres: " TTC" });
  assert.equal(ceQuiManqueEnMots("marge", "fournisseur"), "Votre marge sur le matériel est à donner, dans Ce que je paie.");
  assert.equal(ceQuiManqueEnMots("marge", "partenaire"), "Votre marge sur la main d’œuvre est à donner, dans Ce que je paie.");
  assert.equal(ceQuiManqueEnMots("tva", "fournisseur"), "La TVA de ce prix est à donner, dans Ce que je paie.");
});

test("en franchise, le sapin se chiffre sur ce qu'il paie : 18,99 € × 30 %, et la phrase dit TTC", () => {
  const sapin = enAchat({ ...ciment, id: "s", nom: "Nordmann coupé 150/175", unite: "pièce", prixHt: "18.00", tauxTva: "5.50", societeNom: "Ferme des Coteaux" }, "franchise");
  const p = prixDepuisAchat(sapin, 2, { materiel: "1.30", mainOeuvre: null });
  assert.equal(p.venteHt, "49.37");
  assert.equal(p.manque, null);
  assert.equal(sp(p.source), "Acheté 37,98 € TTC chez Ferme des Coteaux le 12/10/2026, plus 30 %, votre marge sur le matériel.");
  assert.equal(sp(p.achatRetenu ?? ""), "Ferme des Coteaux, 18,99 € TTC la pièce");
  // Le même prix chez une entreprise qui récupère la TVA : rien ne change.
  const soumis = prixDepuisAchat(enAchat({ ...sapin }, "assujettie"), 2, { materiel: "1.30", mainOeuvre: null });
  assert.equal(soumis.venteHt, "46.80");
  assert.equal(sp(soumis.source), "Acheté 36,00 € chez Ferme des Coteaux le 12/10/2026, plus 30 %, votre marge sur le matériel.");
  assert.equal(sp(soumis.achatRetenu ?? ""), "Ferme des Coteaux, 18,00 € HT la pièce");
});

test("en franchise, un prix sans TVA connue laisse la ligne à chiffrer et dit pourquoi (« La À »)", () => {
  const photinia = enAchat({ ...ciment, id: "p", nom: "Photinia Red Robin", unite: "pièce", prixHt: "24.00", tauxTva: null, societeNom: "Pépinière du Val" }, "franchise");
  const p = prixDepuisAchat(photinia, 1, { materiel: "1.30", mainOeuvre: null });
  assert.equal(p.venteHt, null);
  assert.equal(p.manque, "tva");
  assert.equal(p.achatRetenu, null);
  assert.equal(sp(p.source), "Acheté 24,00 € HT chez Pépinière du Val le 12/10/2026. Donnez la TVA de ce prix, dans Ce que je paie.");
  const ligne = prixDUneLigneDictee("un photinia", 1, { tarifs: [], achats: [photinia], marges: { materiel: "1.30", mainOeuvre: null } });
  assert.equal(ligne.origine, "a_chiffrer");
  assert.equal(ligne.montant, null);
  assert.equal(ligne.achatRetenu, undefined);
  assert.match(ligne.detail, /Donnez la TVA de ce prix/);
  // Sans marge non plus : la marge se demande d'abord, comme avant.
  assert.equal(prixDepuisAchat(photinia, 1, { materiel: null, mainOeuvre: null }).manque, "marge");
});

test("en franchise, le moins cher se compte TTC ; un prix sans TVA connue passe après", () => {
  // 9,80 € à 5,5 % (10,34 TTC) coûte moins que 8,90 € à 20 % (10,68 TTC).
  const val = enAchat({ ...ciment, id: "t1", nom: "Terreau horticole 50 L", prixHt: "9.80", tauxTva: "5.50", societeNom: "Pépinières du Val" }, "franchise");
  const garnier = enAchat({ ...ciment, id: "t2", nom: "Terreau universel 40 L", prixHt: "8.90", tauxTva: "20.00", societeNom: "Matériaux Garnier" }, "franchise");
  const inconnu = enAchat({ ...ciment, id: "t3", nom: "Terreau 40 L", prixHt: "5.00", tauxTva: null, societeNom: "Gedimat" }, "franchise");
  assert.deepEqual(prixAchatsProposes("Sac de terreau", [inconnu, garnier, val]).map((c) => c.id), ["t1", "t2", "t3"]);
  assert.equal(prixAchatCorrespondant("Sac de terreau", [inconnu, garnier, val])?.id, "t1");
});

// Le nom d'un fournisseur tapé sur la fiche, d'un nouveau venu d'une étiquette,
// d'un document reçu ou d'un ticket corrigé : une seule règle (28 décembre 2026).
test("le nom d'une société se range sur une ligne, 120 signes au plus, sans blanc au bout ; rien d'écrit, rien", () => {
  assert.equal(nomDeLaSociete("  Pépinière\n  Morel  "), "Pépinière Morel");
  const coupe = nomDeLaSociete(`${"a".repeat(119)} b`);
  assert.equal(coupe, "a".repeat(119), "la coupe a laissé une espace au bout du nom");
  assert.equal(nomDeLaSociete("x".repeat(200))?.length, 120);
  assert.equal(nomDeLaSociete("   "), null);
  assert.equal(nomDeLaSociete(undefined), null);
});

console.log(`\n${passed} test(s) réussi(s), ${failed} échoué(s).`);
if (failed > 0) process.exit(1);
