// LE FEC TIRÉ AU HASARD (15 décembre 2026). Sa consigne : *« il faut qu'on
// n'ait aucun problème sur l'aspect comptable »*.
//
// Des dossiers tirés au hasard, graine fixe : factures à un, deux ou trois
// taux, avoirs, règlements en plusieurs fois, en espèces ou par virement, un
// virement plus grand que le dû, des lignes de toutes les catégories, les deux
// régimes de TVA et la franchise. Ce que chaque dossier doit tenir :
//   · chaque écriture équilibrée, aucun montant négatif ;
//   · la TVA collectée du FEC égale celle de l'écran TVA (`entreesDuReleve`),
//     au centime ;
//   · ce qui reste en attente (44574) égale la TVA de ce qui n'est pas payé ;
//   · la banque, la caisse et le compte client tombent juste.
//
// Il a su rougir : avec l'ancienne règle du FEC (un prorata arrondi par
// règlement, sur le montant viré), 584 dossiers sur 2 000 tombaient faux.
import { categoriesDuSens, type CleCompta } from "../src/lib/categories-comptables";
import { encaissementsEnEspeces, montantsDeLaLigne, registreDesVentes, reglementDe, type FactureDuDossier, type LigneComptable } from "../src/lib/dossier-du-comptable";
import { entreesDuReleve } from "../src/lib/exigibilite-tva";
import { ecrituresDuDossier, ecrituresEquilibrees } from "../src/lib/fec-import";

let graine = 7;
const hasard = () => {
  graine = (graine * 1103515245 + 12345) % 2147483648;
  return graine / 2147483648;
};
const entier = (a: number, b: number) => a + Math.floor(hasard() * (b - a + 1));
const un = <T,>(xs: readonly T[]) => xs[Math.floor(hasard() * xs.length)]!;
const jour = () => `2026-10-${String(entier(1, 31)).padStart(2, "0")}`;
const COMPTES = { clients: "411", fournisseurs: "401", banque: "512", caisse: "530", ventes: "706", tvaCollectee: "44571", tvaEnAttente: "44574", tvaDeductible: "44566", tvaAutoliquidee: "4452", attente: "471" };
const OCTOBRE = { du: "2026-10-01", au: "2026-10-31", debut: null, apres: null, jusqua: null };
const txt = (c: number) => (c / 100).toFixed(2);

let ecarts = 0;
let dossiers = 0;
const tours = 1500;
for (let t = 0; t < tours; t++) {
  const franchise = hasard() < 0.15;
  const exigibilite = hasard() < 0.6 ? ("encaissements" as const) : ("debits" as const);
  const factures: FactureDuDossier[] = [];
  const lignes: LigneComptable[] = [];
  let n = 0;
  for (let i = 0; i < entier(0, 6); i++) {
    const taux = [...new Set(Array.from({ length: entier(1, 3) }, () => un(["5.50", "10.00", "20.00"])))];
    const parTaux = taux.map((tx) => {
      const ht = entier(1, 500000);
      return { taux: tx, ht, tva: franchise ? 0 : Math.round((ht * Number(tx)) / 100) };
    });
    const ht = parTaux.reduce((s, p) => s + p.ht, 0);
    const tva = parTaux.reduce((s, p) => s + p.tva, 0);
    const f: FactureDuDossier = { numero: `F-${String(++n).padStart(3, "0")}`, date: jour(), emiseLe: null, client: un(["M. Roux", "Mme Perrin", "SCI Les Tilleuls"]), chantier: null, parTaux, ht, tva, ttc: ht + tva, avoirs: [], paiements: [] };
    // Des avoirs : chacun sur un taux, jamais plus que ce que ce taux porte encore.
    const reste = new Map(parTaux.map((p) => [p.taux, { ...p }]));
    for (let a = 0; a < (hasard() < 0.3 ? entier(1, 2) : 0); a++) {
      const r = reste.get(un(taux))!;
      if (r.ht < 2) continue;
      const aht = entier(1, r.ht);
      const atva = franchise ? 0 : Math.min(r.tva, Math.round((aht * Number(r.taux)) / 100));
      r.ht -= aht;
      r.tva -= atva;
      f.avoirs.push({ numero: `AV-${f.numero}-${a}`, date: jour(), saisiLe: null, parTaux: [{ taux: r.taux, ht: aht, tva: atva }], ht: aht, tva: atva, ttc: aht + atva });
    }
    const du = f.ttc - f.avoirs.reduce((s, a) => s + a.ttc, 0);
    // Des règlements : parfois tout, parfois une partie, en une ou plusieurs fois.
    let aPayer = hasard() < 0.5 ? du : entier(0, du);
    let k = 0;
    while (aPayer > 0 && k < 4) {
      const m = k === 3 || hasard() < 0.4 ? aPayer : entier(1, aPayer);
      f.paiements.push({ id: `${f.numero}-p${k}`, date: jour(), saisiLe: null, montant: m, especes: hasard() < 0.3 });
      aPayer -= m;
      k++;
    }
    factures.push(f);
    for (const p of f.paiements.filter((x) => !x.especes)) {
      const trop = hasard() < 0.1 ? entier(1, 5000) : 0;
      lignes.push({ ref: f.numero, jour: p.date, libelle: "VIR", sens: "entree", ttc: p.montant + trop, ht: p.montant + trop, tva: 0, tvaNonLue: false, cle: "clients", compte: "411", compteTva: null, tiers: null, pieceDate: null, achat: false, facture: reglementDe(f, p.id), justificatif: "facture-emise", pieceEnMots: "" });
    }
  }
  // Les autres lignes de la banque, de toutes les catégories.
  for (let i = 0; i < entier(0, 12); i++) {
    const sens = hasard() < 0.7 ? ("sortie" as const) : ("entree" as const);
    const cle: CleCompta = un(categoriesDuSens(sens).filter((c) => c !== "clients"));
    const ttc = entier(1, 300000);
    const genre = un(["ticket", "facture", "non-lue", "aucune"] as const);
    const ttcPiece = hasard() < 0.7 ? ttc : entier(1, 400000);
    const autoliquidee = sens === "sortie" && genre === "ticket" && hasard() < 0.1 ? entier(1, 80000) : null;
    const piece =
      genre === "ticket"
        ? { genre, tva: autoliquidee !== null ? 0 : hasard() < 0.1 ? null : entier(0, Math.round(ttcPiece * 0.2)), ttc: ttcPiece, autoliquidee }
        : genre === "facture"
          ? { genre, ht: hasard() < 0.1 ? null : Math.round(ttcPiece / 1.2), ttc: ttcPiece }
          : { genre };
    const m = montantsDeLaLigne({ cle, sens, ttc, franchise, perdu: hasard() < 0.1, piece: piece as never });
    const achat = sens === "sortie" && genre === "facture" && hasard() < 0.5;
    lignes.push({ ref: `A ${i}`, jour: jour(), libelle: "", sens, ttc, ...m, cle, compte: "6xx", compteTva: m.tva > 0 ? "44566" : null, tiers: hasard() < 0.5 ? "Fournisseur" : null, pieceDate: achat ? "2026-09-28" : null, achat, facture: null, justificatif: "motif", pieceEnMots: "" });
  }
  const ventes = registreDesVentes(factures, OCTOBRE).periode;
  const especes = encaissementsEnEspeces(factures, OCTOBRE);
  const ecr = ecrituresDuDossier({ du: OCTOBRE.du, au: OCTOBRE.au, exigibilite, franchise, comptes: COMPTES, ventes, lignes, especes, corrections: [] });
  dossiers++;
  const faute = (quoi: string) => {
    ecarts++;
    if (ecarts <= 8) console.log(`tour ${t} (${exigibilite}${franchise ? ", franchise" : ""}) : ${quoi}`);
  };
  const eq = ecrituresEquilibrees(ecr);
  if (!eq.ok) faute(`déséquilibrées ${eq.desequilibrees.slice(0, 3).join(", ")}`);
  if (ecr.some((x) => x.debit < 0 || x.credit < 0)) faute("un montant négatif");
  if (ecr.some((x) => x.debit > 0 && x.credit > 0)) faute("un mouvement au débit ET au crédit");
  // La TVA déclarée : l'écran TVA et le FEC, au centime.
  const releve = factures
    .flatMap((f) =>
      entreesDuReleve(
        { dateEmission: f.date, totalHt: txt(f.ht), totalTva: txt(f.tva), totalTtc: txt(f.ttc), avoirs: f.avoirs.map((a) => ({ numero: a.numero, date: a.date, ht: txt(a.ht), tva: txt(a.tva), ttc: txt(a.ttc) })) },
        f.paiements.map((p) => ({ date: p.date, montant: txt(p.montant) })),
        exigibilite
      )
    )
    .reduce((s, e) => s + Math.round(Number(e.tva) * 100), 0);
  const collectee = ecr.filter((x) => x.compte === "44571").reduce((s, x) => s + x.credit - x.debit, 0);
  if (!franchise && collectee !== releve) faute(`44571 au FEC ${collectee}, écran TVA ${releve}`);
  if (franchise && collectee !== 0) faute(`TVA collectée en franchise : ${collectee}`);
  // Ce qui reste en attente = la TVA des factures pas encore payées.
  if (exigibilite === "encaissements" && !franchise) {
    const attente = ecr.filter((x) => x.compte === "44574").reduce((s, x) => s + x.credit - x.debit, 0);
    const attendu = factures.reduce((s, f) => s + f.tva - f.avoirs.reduce((a, v) => a + v.tva, 0), 0) - releve;
    if (attente !== attendu) faute(`44574 au FEC ${attente}, attendu ${attendu}`);
  }
  // La caisse : ce qui y entre égale les espèces reçues, moins les dépôts.
  const caisse = ecr.filter((x) => x.compte === "530").reduce((s, x) => s + x.debit - x.credit, 0);
  const attenduCaisse = especes.reduce((s, x) => s + x.montant, 0) - lignes.filter((l) => l.cle === "especesDeposees").reduce((s, l) => s + l.ttc, 0);
  if (caisse !== attenduCaisse) faute(`caisse ${caisse}, attendu ${attenduCaisse}`);
  // La banque : chaque centime du relevé, une fois.
  const banque = ecr.filter((x) => x.compte === "512").reduce((s, x) => s + x.debit - x.credit, 0);
  const attenduBanque = lignes.reduce((s, l) => s + (l.sens === "entree" ? l.ttc : -l.ttc), 0);
  if (banque !== attenduBanque) faute(`banque ${banque}, attendu ${attenduBanque}`);
  // Le client : facturé, moins avoirs, moins tout ce qu'il a versé.
  const clients = ecr.filter((x) => x.compte === "411").reduce((s, x) => s + x.debit - x.credit, 0);
  const attenduClients = ventes.reduce((s, v) => s + v.ttc, 0) - especes.reduce((s, x) => s + x.montant, 0) - lignes.filter((l) => l.cle === "clients").reduce((s, l) => s + l.ttc, 0);
  if (clients !== attenduClients) faute(`clients ${clients}, attendu ${attenduClients}`);
}
console.log(`${dossiers} dossiers, ${ecarts} écart(s)`);
process.exit(ecarts > 0 ? 1 : 0);
