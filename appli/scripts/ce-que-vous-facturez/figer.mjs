// Fige les vrais écrans des planches `appli/soignee/ce-que-vous-facturez.html`
// et `appli/soignee/les-mots-du-devis.html`, sur les cas de `poser-le-cas.mjs` :
// Mon entreprise, la facture de Jardins Tardifs, celle de Paysages Lemoine
// avant et après « Envoyer en PDF » (la liste de ce qui manque), le devis
// complet. Usage, le serveur sur la base de démonstration :
//   ATLAS_ADRESSE=http://localhost:3000 node appli/scripts/ce-que-vous-facturez/figer.mjs <dossier> <chantier Tardifs> <chantier Lemoine>
import { writeFileSync } from "node:fs";
import { ouvrir, corps, feuilles, BASE } from "../../../scripts/planche-figee/figer.mjs";
const [D, chantierTardifs, chantierLemoine] = process.argv.slice(2);
if (!chantierLemoine) throw new Error("Usage : node figer.mjs <dossier> <chantier Tardifs> <chantier Lemoine>");
const { nav, contexte, page } = await ouvrir();
const sortie = { css: [] };
const aller = async (chemin, attendre) => {
  await page.goto(`${BASE}${chemin}`, { waitUntil: "networkidle", timeout: 120000 });
  await page.waitForSelector(attendre, { timeout: 60000 });
  await page.waitForTimeout(800);
  sortie.css.push(await feuilles(page, contexte));
};
await aller("/reglages/identite", "text=Je reverse ma TVA aux impôts");
sortie.reg = await corps(page, contexte);
await aller(`/chantiers/${chantierTardifs}/facture`, "text=Envoyer en PDF");
sortie.fac = await corps(page, contexte);
await aller(`/chantiers/${chantierLemoine}/facture`, "text=Envoyer en PDF");
sortie.sirAuj = await corps(page, contexte);
await page.getByRole("button", { name: "Envoyer en PDF" }).click();
await page.waitForSelector('[data-atlas="mentions-manquantes"]', { timeout: 60000 });
await page.waitForTimeout(500);
sortie.sirA = await corps(page, contexte);
console.log(await page.locator('[data-atlas="mentions-manquantes"]').innerText());
writeFileSync(`${D}/figes.json`, JSON.stringify(sortie));
// Le devis complet, rappel des pénalités allumé, pour « Les mots du devis ».
await aller(`/chantiers/${chantierTardifs}/devis-complet`, "text=En cas de retard de paiement");
writeFileSync(`${D}/devis.json`, JSON.stringify({ css: sortie.css.at(-1), devis: await corps(page, contexte) }));
await nav.close();
