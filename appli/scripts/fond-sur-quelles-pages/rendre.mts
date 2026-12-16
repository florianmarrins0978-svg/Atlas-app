// Compose le devis de la démo par la fonction même de l'aperçu
// (`genererPdfPourApercu`) : un devis envoyé se sert depuis son exemplaire
// rangé, qui ignore le fond réglé depuis. Ici, il se recompose avec les places
// d'aujourd'hui, comme le prochain devis qu'il enverra.
//
// Usage : npx tsx appli/scripts/fond-sur-quelles-pages/rendre.mts <devisId> <utilisateurId> <entrepriseId> <sortie.pdf>
import { writeFileSync } from "node:fs";
import { genererPdfPourApercu } from "../../../src/server/repositories/devis.ts";

const [devisId, utilisateurId, entrepriseId, sortie] = process.argv.slice(2);
writeFileSync(sortie, await genererPdfPourApercu({ utilisateurId, entrepriseId }, devisId));
process.exit(0);
