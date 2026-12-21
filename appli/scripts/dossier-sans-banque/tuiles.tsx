// Le rendu des VRAIES tuiles du moyen (`src/components/atlas/TuilesDuMoyen.tsx`),
// celles qu'il a choisies le 19 décembre, pour « Payé par » sur la planche
// `appli/soignee/dossier-sans-banque.html` : le code de l'appli, pas une copie
// dessinée. Usage : npx tsx --tsconfig tsconfig.json appli/scripts/dossier-sans-banque/tuiles.tsx <sortie.html>
import { writeFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import TuilesDuMoyen from "../../../src/components/atlas/TuilesDuMoyen";

writeFileSync(process.argv[2]!, renderToStaticMarkup(<TuilesDuMoyen touche={null} eteintes={false} onChoisir={() => {}} />));
