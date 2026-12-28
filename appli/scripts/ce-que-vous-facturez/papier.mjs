// Rend le vrai PDF d'une facture en brouillon, par l'aperçu de l'appli.
// Le papier « Proposé » de la planche est rendu par le même moteur, avec
// `papier-propose.diff` appliqué le temps du rendu (puis retiré) :
//   git apply appli/scripts/ce-que-vous-facturez/papier-propose.diff
//   PLANCHE_CATEGORIE="Prestations de services" npx tsx appli/scripts/ce-que-vous-facturez/papier.mjs <chantier> prop.pdf
//   git apply -R appli/scripts/ce-que-vous-facturez/papier-propose.diff
import { writeFileSync } from "node:fs";
import { pool } from "../../../src/server/db/client";
import { genererPdfFacturePourApercu, getFacturePourChantier } from "../../../src/server/repositories/factures";
import { leCompteDeDemo } from "../../../scripts/_compte-de-demo";

const [chantier, sortie] = process.argv.slice(2);
const ctx = await leCompteDeDemo();
const lue = await getFacturePourChantier(ctx, chantier);
if (!lue) throw new Error(`Aucune facture sur le chantier ${chantier}.`);
writeFileSync(sortie, await genererPdfFacturePourApercu(ctx, lue.facture.id));
await pool.end();
