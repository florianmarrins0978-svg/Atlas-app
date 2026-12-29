// Les PDF de la planche « Le dossier dit la méthode des taux »
// (`appli/soignee/dossier-dit-la-methode.html`), sur un compte fictif.
// Sa demande du 27 décembre 2026 : « Pour la 2, tu peux me faire la planche »,
// la 2 étant : le dossier du comptable ne dit pas qu'il a choisi « d'abord le
// taux le plus haut » (le document de retour de la méthode, sur la branche
// `claude/eager-thompson-3pcx0j`). Décembre, la méthode choisie : l'acompte de
// 513 € de Mme Garnier, tout à 20 % (sa facture d'acompte F2026-000001, ses
// chiffres écrits ici tels que la méthode les donne), puis la facture de la
// salle de bains F2026-000002, à 20 % et à 10 %.
//   sans : le PDF sans la phrase : rien ne dit pourquoi l'acompte est tout à 20 % ;
//   a    : sa réponse « A » du 27 décembre 2026, telle que le code la compose
//          depuis : la phrase de `phraseDeLaMethode` en tête du registre des
//          ventes, à côté de celle qui dit quand la TVA est due ;
//   b    : une ligne de plus sur la couverture, sous l'entreprise, composée par
//          une copie du code du PDF où sa retouche est posée (`../_copie-du-pdf.ts`).
// Rien n'est écrit dans la base ni dans `src/`.
// Usage :
//   npx tsx appli/scripts/dossier-dit-la-methode/exemple.ts <dossier de sortie>
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { composerDossierComptable, type DonneesDossier } from "../../../src/server/pdf/dossier-comptable-pdf";
import { phraseDeLaMethode, piecesDesAcomptes, type FactureDAcompteDuDossier, type RangDuRegistre } from "../../../src/lib/dossier-du-comptable";
import { copieRetouchee } from "../_copie-du-pdf";

const S = resolve(process.argv[2]!);
mkdirSync(S, { recursive: true });

const acompte: FactureDAcompteDuDossier = {
  numero: "F2026-000001",
  date: "2026-12-02",
  creeeLe: new Date("2026-12-02T10:00:00Z"),
  client: "Mme Garnier",
  devis: "2026-000004",
  travaux: null,
  paiementId: "p1",
  payeLe: "2026-12-02",
  parTaux: [{ taux: "20.00", ht: 42750, tva: 8550 }],
  ht: 42750,
  tva: 8550,
  ttc: 51300,
  dAbordLePlusHaut: true,
};
const facture: RangDuRegistre = {
  numero: "F2026-000002",
  genre: "facture",
  facture: "F2026-000002",
  date: "2026-12-10",
  client: "Mme Garnier",
  chantier: "Salle de bains",
  categorie: null,
  parTaux: [
    { taux: "20.00", ht: 60000, tva: 12000 },
    { taux: "10.00", ht: 90000, tva: 9000 },
  ],
  ht: 150000,
  tva: 21000,
  ttc: 171000,
  acomptes: [{ ht: 42750, tva: 8550, ttc: 51300, paiementId: "p1" }],
  tvaDueALEmission: 0,
  payeeLe: "2026-12-22",
  enPartie: false,
  reste: 0,
};
const comptes = { clients: "411", acomptesRecus: "4191", ventes: "706", tvaCollectee: "44571", tvaEnAttente: "44574", tvaDeductible: "44566", tvaImmobilisations: "44562", tvaAutoliquidee: "4452", apport: "108" };
const decembre: DonneesDossier = {
  entreprise: { nom: "Atelier Démo", siret: "123 456 789 00012", adresse: "1 rue de l'Essai, 75000 Paris" },
  banque: null,
  du: "2026-12-01",
  au: "2026-12-31",
  rangeLe: "2026-12-31",
  corrections: [],
  gardeJusquAu: "2036-12-31",
  lignes: [],
  ventes: { periode: [facture], avant: [] },
  facturesDAcompte: [acompte],
  piecesDesAcomptes: piecesDesAcomptes([acompte]),
  annulations: [],
  comptes,
  exigibilite: "encaissements",
  regime: "encaissements",
  phraseDesTaux: null,
  franchise: false,
  enAttente: 0,
  encaisse: 171000,
};

// La facture d'acompte de Mme Garnier, au registre : son acompte s'est figé d'abord au taux le plus haut.
const phraseDeA = phraseDeLaMethode({ exigibilite: decembre.exigibilite, vousFacturez: null, franchise: decembre.franchise, reglements: [], facturesDAcompte: decembre.facturesDAcompte });

const RETOUCHES_DE_B: [string, string][] = [
  [
    "...(d.entreprise.siret ? enLignes([{ t: `SIRET ${d.entreprise.siret}`, police: p.sans, teinte: ENCRE }], 9.5, l1) : []),",
    "...(d.entreprise.siret ? enLignes([{ t: `SIRET ${d.entreprise.siret}`, police: p.sans, teinte: ENCRE }], 9.5, l1) : []),\n        ...enLignes([{ t: \"TVA : d'abord le taux le plus haut\", police: p.sans, teinte: ENCRE }], 9.5, l1),",
  ],
];

const copieDeB = async () =>
  (await copieRetouchee<{ composerDossierComptable: typeof composerDossierComptable }>("dossier-comptable-pdf.ts", `${S}/copie-b.ts`, RETOUCHES_DE_B)).composerDossierComptable;

void (async () => {
  const sorties = {
    sans: await composerDossierComptable(decembre),
    a: await composerDossierComptable({ ...decembre, phraseDesTaux: phraseDeA }),
    b: await (await copieDeB())(decembre),
  };
  for (const [nom, { pdf }] of Object.entries(sorties)) writeFileSync(`${S}/${nom}.pdf`, pdf);
  console.log(`Trois PDF dans ${S}`);
})();
