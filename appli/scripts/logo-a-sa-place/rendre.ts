// Rend le VRAI devis pour la planche « Le logo à sa place » (sa demande du
// 8 décembre 2026 : *« le logo on doit pouvoir le déplacer au doigt et le
// grossir pour mettre où on veut, mais aussi pouvoir mettre un logo en fond de
// page comme sur la photo »*).
//
// Sans base ni serveur : la fabrique seule (`composerDevisPdf`), comme
// `test-allure-pdf.ts`. Deux rendus :
//   - `sans-logo` : la page que la planche découpe (l'en-tête gauche, les
//     références, le corps) pour la remettre en page sous le doigt. Sur un fond
//     BLANC : la planche pose ces morceaux en `multiply` sur le vrai papier, ce
//     qui laisse paraître le logo de fond derrière le texte ;
//   - `avec-logo` : le même devis, logo à sa place d'aujourd'hui. La planche,
//     au repos, doit retomber dessus (contrôlé par `composer.mjs`).
// Les traces (positions de chaque texte) partent avec, pour que la planche
// découpe aux vraies places, jamais à l'œil.
//
// Usage : npx tsx appli/scripts/logo-a-sa-place/rendre.ts <logo.png> <dossier>
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { composerDevisPdf, type DevisPdfData } from "../../../src/server/pdf/devis-pdf";
import { ALLURE_PAR_DEFAUT } from "../../../src/lib/allure-documents";

const [LOGO, SORTIE] = process.argv.slice(2);
mkdirSync(SORTIE, { recursive: true });

// Tout est inventé : l'entreprise de démonstration, celle de l'écran figé.
const DEVIS: DevisPdfData = {
  numeroCommercial: "2026-000012",
  numeroVersion: 1,
  statut: "envoye",
  dateEmission: "2026-12-08",
  validiteJours: 30,
  entrepriseNom: "Atelier Démo",
  entrepriseAdresse: "12 rue des Tilleuls, 49000 Angers",
  entrepriseSiret: "123 456 789 00012",
  entrepriseTelephone: "06 12 34 56 78",
  entrepriseEmail: "contact@atelier-demo.fr",
  entrepriseIban: "FR76 3000 4001 8500 0101 5934 539",
  clientNom: "Lambert",
  clientCivilite: "mr",
  clientAdresse: "8 allée des Charmes, 49100 Angers",
  devise: "EUR",
  tauxTva: "20.00",
  totalHt: "1260.00",
  totalTva: "252.00",
  totalTtc: "1512.00",
  lignes: [
    { libelle: "Taille de haie", quantite: "40", unite: "ml", prixUnitaire: "12.50", montant: "500.00" },
    { libelle: "Évacuation des déchets", quantite: "1", unite: "forfait", prixUnitaire: "180.00", montant: "180.00" },
    { libelle: "Tonte et ramassage", quantite: "1", unite: "forfait", prixUnitaire: "160.00", montant: "160.00" },
    { libelle: "Débroussaillage du talus", quantite: "1", unite: "forfait", prixUnitaire: "420.00", montant: "420.00" },
  ],
};

const logo = { octets: new Uint8Array(readFileSync(LOGO)), mime: "image/png" };

async function rendre() {
  for (const [nom, options] of [
    ["sans-logo", { allure: { ...ALLURE_PAR_DEFAUT, fond: "#ffffff" } }],
    ["avec-logo", { allure: { ...ALLURE_PAR_DEFAUT }, logo }],
  ] as const) {
    const { pdf, trace } = await composerDevisPdf(DEVIS, options);
    writeFileSync(`${SORTIE}/${nom}.pdf`, pdf);
    writeFileSync(`${SORTIE}/${nom}.json`, JSON.stringify(trace));
    console.log(`${nom} : ${trace.pages} page(s), ${trace.textes.length} textes, logos ${JSON.stringify(trace.logos)}`);
  }
  console.log(`papier ${ALLURE_PAR_DEFAUT.fond}`);
}

void rendre();
