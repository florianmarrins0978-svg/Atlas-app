// Les PDF de la planche « Les factures d'acompte au dossier »
// (`appli/soignee/factures-d-acompte-au-dossier.html`), sur un compte fictif.
// Sa réponse à la question 14, le 23 décembre 2026 : « il faut que elle y soit.
// Dans chacun des dossiers ». Deux dossiers : novembre reçoit l'acompte de la
// SARL Bâtir Ouest et sa facture d'acompte F2026-000001 ; décembre, la facture
// des travaux F2026-000002 qui la reprend.
//   aujourdhui : le PDF d'avant sa réponse : F2026-000001 n'est nulle part ;
//   a          : le vrai code : la facture d'acompte à son rang dans le registre
//                des ventes, hors du total, et la facture des travaux la nomme ;
//   b          : un tableau à part sous le registre, « Factures d'acompte ».
//                Composé par une COPIE du code du PDF, où `RETOUCHES_DE_B` est
//                posé ; un repère disparu du code lève.
// Rien n'est écrit dans la base ni dans `src/`. Usage :
//   npx tsx appli/scripts/factures-d-acompte-au-dossier/exemple.ts <dossier de sortie>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { composerDossierComptable, type DonneesDossier } from "../../../src/server/pdf/dossier-comptable-pdf";
import type { FactureDAcompteDuDossier, RangDuRegistre } from "../../../src/lib/dossier-du-comptable";

const S = resolve(process.argv[2]!);
mkdirSync(S, { recursive: true });
const RACINE = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");

const acompte: FactureDAcompteDuDossier = {
  numero: "F2026-000001",
  date: "2026-11-04",
  creeeLe: new Date("2026-11-04T10:00:00Z"),
  client: "SARL Bâtir Ouest",
  devis: "2026-000001",
  paiementId: "p1",
  payeLe: "2026-11-04",
  parTaux: [{ taux: "20.00", ht: 90000, tva: 18000 }],
  ht: 90000,
  tva: 18000,
  ttc: 108000,
};
const decembre: RangDuRegistre[] = [
  { numero: "F2026-000003", genre: "facture", facture: "F2026-000003", date: "2026-12-10", client: "M. Petit", chantier: "Chez M. Petit", parTaux: [{ taux: "10.00", ht: 70000, tva: 7000 }], ht: 70000, tva: 7000, ttc: 77000, acomptes: [], tvaDueALEmission: 0, payeeLe: "2026-12-12", enPartie: false, reste: 0 },
  {
    numero: "F2026-000002",
    genre: "facture",
    facture: "F2026-000002",
    date: "2026-12-16",
    client: "SARL Bâtir Ouest",
    chantier: "Toiture",
    parTaux: [{ taux: "20.00", ht: 300000, tva: 60000 }],
    ht: 300000,
    tva: 60000,
    ttc: 360000,
    acomptes: [{ ht: 90000, tva: 18000, ttc: 108000, paiementId: "p1" }],
    tvaDueALEmission: 0,
    payeeLe: "2026-11-04",
    enPartie: true,
    reste: 252000,
  },
];
const comptes = { clients: "411", acomptesRecus: "4191", ventes: "706", tvaCollectee: "44571", tvaEnAttente: "44574", tvaDeductible: "44566", tvaImmobilisations: "44562", tvaAutoliquidee: "4452", apport: "108" };
const dossier = (du: string, au: string, periode: RangDuRegistre[], acomptes: FactureDAcompteDuDossier[], encaisse: number): DonneesDossier => ({
  entreprise: { nom: "Atelier Démo", siret: null, adresse: "1 rue de l'Essai, 75000 Paris" },
  banque: null,
  du,
  au,
  rangeLe: au,
  gardeJusquAu: `2036${au.slice(4)}`,
  lignes: [],
  ventes: { periode, avant: [] },
  facturesDAcompte: acomptes,
  numerosDesAcomptes: new Map(acomptes.length > 0 || periode.length > 0 ? [[acompte.paiementId, acompte.numero]] : []),
  annulations: [],
  comptes,
  exigibilite: "encaissements",
  franchise: false,
  enAttente: 0,
  encaisse,
});
const novembre = (avec: boolean) => dossier("2026-11-01", "2026-11-30", [], avec ? [acompte] : [], 108000);
const decembreDe = (avec: boolean) => ({ ...dossier("2026-12-01", "2026-12-31", decembre, [], 77000), numerosDesAcomptes: new Map(avec ? [[acompte.paiementId, acompte.numero]] : []) });

/** Ce que b change au code : la facture d'acompte sort de la liste, et prend un tableau à elle, sous le registre. */
const RETOUCHES_DE_B: [string, string][] = [
  [`const rangees: Rangee[] = [...periode, ...acomptes]`, `const rangees: Rangee[] = [...periode]`],
  [
    `    const mot = enLignes([{ t: \`Une facture d'acompte attend au \${d.comptes.acomptesRecus}, hors du total : la facture des travaux la reprend et la nomme.\`, police: p.sans, teinte: ENCRE }], 9, UTILE);
    if (flux.y - 14 - 12 * mot.length < BAS) suite();
    poserLignes(flux.page, mot, MARGE, flux.y - 14, 9, 12);
    flux.y -= 8 + 12 * mot.length;`,
    `    flux.y -= 6;
    tableau(c, flux, suite, \`Factures d'acompte, au \${d.comptes.acomptesRecus}\`,
      [
        { titre: "N°", x: MARGE, aDroite: false },
        { titre: "Date", x: xDate, aDroite: false },
        { titre: "Client, devis", x: xClient, aDroite: false },
        { titre: "HT", x: xHt, aDroite: true },
        ...taux.map((t, i) => ({ titre: \`TVA \${tauxEnMots(t)}\`, x: xTaux[i]!, aDroite: true })),
        { titre: "TTC", x: xTtc, aDroite: true },
        { titre: "Payée le", x: xPayee, aDroite: true },
      ],
      acomptes,
      () => 28,
      (r, pg, yb) => {
        ecrire(pg, r.numero, MARGE, yb, p.gras, 8.5, ENCRE, 64);
        ecrire(pg, jourEtMoisEnChiffres(r.date), xDate, yb, p.sans, 8.5, ENCRE, 32);
        ecrire(pg, r.client, xClient, yb, p.gras, 8.5, ENCRE, lClient);
        ecrire(pg, \`Devis \${r.devis}\`, xClient, yb - 11, p.sans, 8, ENCRE, lClient);
        ecrireADroite(pg, euros(r.ht), xHt, yb, p.sans, 8.5);
        taux.forEach((t, i) => ecrireADroite(pg, euros(tvaAuTaux(r, t)), xTaux[i]!, yb, p.sans, 8.5));
        ecrireADroite(pg, euros(r.ttc), xTtc, yb, p.sans, 8.5);
        ecrireADroite(pg, jourEtMoisEnChiffres(r.payeLe), xPayee, yb, p.sans, 8.5);
      });`,
  ],
];

async function copieDeB(): Promise<typeof composerDossierComptable> {
  let source = readFileSync(`${RACINE}/src/server/pdf/dossier-comptable-pdf.ts`, "utf8")
    .replace(/from "@\//g, `from "${RACINE}/src/`)
    .replace(`from "../logger"`, `from "${RACINE}/src/server/logger"`)
    .replace(`from "./image-du-pdf"`, `from "${RACINE}/src/server/pdf/image-du-pdf"`)
    .replace(`from "pdf-lib"`, `from "${RACINE}/node_modules/pdf-lib/cjs/index.js"`);
  for (const [repere, remplace] of RETOUCHES_DE_B) {
    if (source.split(repere).length !== 2) throw new Error(`Le repère « ${repere.trim().slice(0, 60)} » n'est plus une fois et une seule dans le code du PDF.`);
    source = source.replace(repere, () => remplace);
  }
  const chemin = `${S}/copie-b.ts`;
  writeFileSync(chemin, source);
  return (await import(pathToFileURL(chemin).href)).composerDossierComptable;
}

void (async () => {
  const b = await copieDeB();
  const sorties = {
    "aujourdhui-nov": await composerDossierComptable(novembre(false)),
    "aujourdhui-dec": await composerDossierComptable(decembreDe(false)),
    "a-nov": await composerDossierComptable(novembre(true)),
    "a-dec": await composerDossierComptable(decembreDe(true)),
    "b-nov": await b(novembre(true)),
    "b-dec": await b(decembreDe(true)),
  };
  for (const [nom, { pdf }] of Object.entries(sorties)) writeFileSync(`${S}/${nom}.pdf`, pdf);
  console.log(`Six PDF dans ${S}`);
})();
