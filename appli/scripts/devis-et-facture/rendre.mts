// Rend la première page du VRAI devis et de la VRAIE facture pour la planche
// « La même chose pour la facture » : l'écran « Placer mon logo » les découpe
// et les remet en page sous le doigt. Sans base ni serveur, la fabrique seule.
//
// Chaque police que l'écran propose, pour chaque document. Le fond est blanc et
// l'accent rouge vif : la planche rend le blanc transparent et remplace le
// rouge par l'accent choisi, donc la page suit chaque réglage.
//
// Usage : npx tsx appli/scripts/devis-et-facture/rendre.mts <dossier>
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { composerDevisPdf, type DevisPdfData } from "../../../src/server/pdf/devis-pdf";
import { composerFacturePdf, type FacturePdfData } from "../../../src/server/pdf/facture-pdf";
import { TYPOGRAPHIES } from "../../../src/lib/allure-documents";

const S = process.argv[2]!;
mkdirSync(S, { recursive: true });

// Tout est inventé : le dépôt est public.
const commun = {
  entrepriseNom: "Atelier Démo",
  entrepriseAdresse: "12 rue des Tilleuls, 49000 Angers",
  entrepriseSiret: "123 456 789 00012",
  entrepriseTelephone: "06 12 34 56 78",
  entrepriseEmail: "contact@atelier-demo.fr",
  clientNom: "Lambert",
  clientAdresse: "8 allée des Charmes, 49100 Angers",
  devise: "EUR",
  tauxTva: "20.00",
  totalHt: "680.00",
  totalTva: "136.00",
  totalTtc: "816.00",
  lignes: [
    { libelle: "Taille de haie", quantite: "40", unite: "ml", prixUnitaire: "12.50", montant: "500.00" },
    { libelle: "Évacuation des déchets", quantite: "1", unite: "forfait", prixUnitaire: "180.00", montant: "180.00" },
  ],
};
const DEVIS: DevisPdfData = { ...commun, numeroCommercial: "2026-000012", numeroVersion: 1, statut: "envoye", dateEmission: "2026-12-08", validiteJours: 30 };
const FACTURE: FacturePdfData = { ...commun, numeroCommercial: "F2026-000012", dateEmission: "2026-12-18", dateEcheance: "2027-01-17", numeroDevis: "2026-000012" };

const enTetes: Record<string, unknown> = {};
for (const { clef } of TYPOGRAPHIES) {
  const options = { allure: { typographie: clef, fond: "#ffffff", accent: "#ff0000" } };
  for (const [nom, r] of [
    ["devis", await composerDevisPdf(DEVIS, options)],
    ["facture", await composerFacturePdf(FACTURE, options)],
  ] as const) {
    if (!r.trace.enTete) throw new Error(`${nom} : la fabrique n'a pas tracé l'en-tête`);
    const cle = `${nom}-${clef}`;
    writeFileSync(`${S}/${cle}.pdf`, r.pdf);
    execFileSync("pdftocairo", ["-png", "-singlefile", "-f", "1", "-r", "144", `${S}/${cle}.pdf`, `${S}/${cle}`]);
    enTetes[cle] = r.trace.enTete;
  }
}
writeFileSync(`${S}/en-tetes.json`, JSON.stringify(enTetes));
// Huit gris et huit rouges suffisent à du texte, et la planche s'ouvre sur un
// téléphone. La palette se donne : choisie par l'outil, elle perdait le rouge.
execFileSync("python3", ["-c", `
import sys, glob
from PIL import Image
p = Image.new("P", (1, 1))
n = [round(i * 255 / 7) for i in range(8)]
p.putpalette([v for i in n for v in (i, i, i)] + [v for i in n for v in (255, i, i)])
for f in glob.glob(sys.argv[1] + "/*-*.png"):
    if "devis-" in f or "facture-" in f:
        Image.open(f).convert("RGB").quantize(palette=p, dither=Image.Dither.NONE).save(f, optimize=True)
`, S]);
console.log(`${Object.keys(enTetes).length} pages rendues`);
