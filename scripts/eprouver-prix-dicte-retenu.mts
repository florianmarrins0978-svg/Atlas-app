/**
 * SON PRIX DICTÉ RESSERT AU CHANTIER SUIVANT, de la phrase dite au devis,
 * contre le VRAI modèle et sous `atlas_app`.
 *
 * Sa question du 28 décembre 2026 : *« haie de laurier, 18 € du mètre
 * linéaire. La prochaine fois que je dicte haie de laurier 20 m, elle connaît
 * le prix et le marque. »* Les suites base (`test-haie-par-essence-db.ts`,
 * `test-prix-dicte-db.ts`) partent d'une lecture fabriquée ; celle-ci part de
 * la phrase, comme lui.
 *
 *   source scripts/monter-base-locale.sh
 *   NODE_USE_ENV_PROXY=1 LLM_PROVIDER=openai OPENAI_API_KEY=… npx tsx scripts/eprouver-prix-dicte-retenu.mts
 *
 * Code 1 si le second devis ne vaut pas 20 × 18, ou si le modèle n'a pas lu.
 */
import { pool } from "../src/server/db/client";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as brouillonsRepo from "../src/server/repositories/brouillons-informations";
import { listerLignesPrix } from "../src/server/repositories/lignes-prix";
import { confirmerBrouillon } from "../src/server/ai/services/brouillon-service";
import { extraire } from "../src/server/ai/services/extraction-service";
import { preparerPropositionPrix } from "../src/server/chiffrage/proposition-prix";
import { appliquerPropositionPrix } from "../src/server/chiffrage/appliquer-proposition";

const { entreprise, utilisateurId } = await entreprisesRepo.creerEntreprise(
  { nom: "Prix retenu" },
  { email: `prix-retenu-${Date.now()}@t.test` }
);
const A = { entrepriseId: entreprise.id, utilisateurId };

async function dicter(phrase: string) {
  const r = await extraire(phrase);
  if (!r.succes || r.lecture === "litterale") { console.log("ÉCHEC : le modèle n'a pas lu"); process.exit(1); }
  const p = r.proposition.prestations.map((x) => [x.libelle, x.quantite, x.unite, x.prix, x.prixUnitaire]);
  console.log("  lu :", JSON.stringify(p));
  const c = await chantiersRepo.creerChantier(A, { nom: "Haie" });
  await brouillonsRepo.enregistrerGeneration(A, c.id, r.proposition, phrase);
  if (!(await confirmerBrouillon(A, c.id)).succes) { console.log("ÉCHEC : brouillon"); process.exit(1); }
  const prop = await preparerPropositionPrix(A, c.id);
  const appli = await appliquerPropositionPrix(A, c.id);
  if (!appli.succes) { console.log("ÉCHEC :", appli.erreur); process.exit(1); }
  const lignes = await listerLignesPrix(A, c.id);
  for (const l of lignes) console.log(`  devis : ${l.libelle} | ${l.quantite} ${l.unite ?? ""} × ${l.prixUnitaire} = ${l.montant}${l.aChiffrer ? " (à chiffrer)" : ""}`);
  return { lignes, prop };
}

console.log("1. « Taille d'une haie de laurier, 30 mètres linéaires, 18 euros du mètre linéaire »");
await dicter("Taille d'une haie de laurier, 30 mètres linéaires, 18 euros du mètre linéaire.");
console.log("2. « Taille d'une haie de laurier, 20 mètres »");
const { lignes } = await dicter("Taille d'une haie de laurier, 20 mètres.");
const total = lignes.reduce((s, l) => s + Number(l.montant), 0);
console.log(`=> second devis : ${total} € (attendu 360)`);
await pool.end();
process.exit(total === 360 ? 0 : 1);
