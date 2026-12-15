// Fige les vrais écrans de la planche « Envoyer par WhatsApp »
// (`appli/envoyer-par-whatsapp.html`, CLAUDE.md §3 bis, 2 quinquies) : le
// chantier neuf et son choix d'envoi, la feuille « Choisir la date », la
// facture avant et après « Envoyer la facture ». Le devis part pour de vrai,
// la facture aussi : c'est ainsi que l'écran d'après se fige tel qu'il est.
// Usage, sur une base de démonstration :
//   ATLAS_ADRESSE=http://localhost:3000 npx tsx appli/scripts/envoyer-par-whatsapp/figer.mts <dossier>
//   node appli/scripts/envoyer-par-whatsapp/composer.mjs <dossier> appli/envoyer-par-whatsapp.html
import { ouvrir, feuilles, corps, BASE } from "../../../scripts/planche-figee/figer.mjs";
import { writeFileSync, mkdirSync } from "node:fs";

const S = process.argv[2]!;
mkdirSync(S, { recursive: true });

async function toilesEnImages(page: any) {
  await page.evaluate(() => {
    document.querySelectorAll("canvas").forEach((c) => {
      const img = document.createElement("img");
      img.src = c.toDataURL("image/png");
      img.className = c.className;
      img.setAttribute("style", c.getAttribute("style") ?? "");
      img.style.width = c.getBoundingClientRect().width + "px";
      img.style.height = c.getBoundingClientRect().height + "px";
      c.replaceWith(img);
    });
  });
}

const ouvert = await ouvrir();
const { nav, contexte } = ouvert;
let page = ouvert.page;
const css = new Set<string>();
const etats: Record<string, any> = {};
const figer = async (nom: string) => {
  css.add(await feuilles(page, contexte));
  etats[nom] = await corps(page, contexte);
  await page.screenshot({ path: `${S}/${nom}.png`, fullPage: true });
  console.log("figé :", nom);
};

await page.goto(`${BASE}/chantiers/nouveau`, { waitUntil: "networkidle" });
await page.getByLabel(/Nom du client/i).fill("Ludovic");
await page.fill('input[placeholder="06 12 34 56 78"]', "06 79 98 45 14");
await page.fill('[placeholder="12 rue des Lilas, Nantes"]', "10 rue Denfert Rochereau, Mantes-la-Jolie");
await page.waitForTimeout(800);
await figer("nouveau");

await page.click('[data-atlas="action-ecrire"]');
await page.waitForURL(/\/chantiers\/[0-9a-f-]{36}\/devis-complet/, { timeout: 90_000 });
const chantierId = page.url().match(/\/chantiers\/([0-9a-f-]{36})/)![1];
console.log("chantier :", chantierId);
await page.waitForSelector("text=Total TTC", { timeout: 90_000 });
await page.getByLabel("Description 1").fill("Élagage d'un chêne");
await page.getByLabel("Prix unitaire 1").fill("600");
await page.getByLabel("Description 1").click();
await page.waitForTimeout(1500);
await page.goto(`${BASE}/chantiers/${chantierId}/devis-complet`, { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Choisir la date" }).click();
await page.waitForSelector('[data-atlas="invite-dates"]', { timeout: 90_000 });
await page.waitForTimeout(1200);
await figer("feuille");

await page.getByRole("button", { name: "Envoyer le devis" }).click();
// L'envoi ramène à l'accueil puis ouvre la messagerie (sms:) : cette seconde
// navigation fait avorter l'attente de Playwright. On lit donc l'adresse.
for (let i = 0; i < 90 && new URL(page.url()).pathname !== "/"; i++) await page.waitForTimeout(1000);
await page.waitForTimeout(2000);
// La messagerie ouverte (sms:) laisse cet onglet sans hydratation : les
// gestes suivants n'y répondent plus. La facture s'ouvre dans un onglet neuf.
await page.close();
page = await contexte.newPage();
await page.goto(`${BASE}/chantiers/${chantierId}/facture`, { waitUntil: "networkidle" });
await page.waitForSelector('button:has-text("Créer la facture"), [data-atlas="envoyer-la-facture"]', { timeout: 90_000 });
// Un appui avant l'hydratation ne fait rien : on réappuie tant que la
// facture n'est pas là.
const creer = page.getByRole("button", { name: /Créer la facture/i });
const envoyerFacture = page.locator('[data-atlas="envoyer-la-facture"]');
for (let i = 0; i < 6 && (await envoyerFacture.count()) === 0; i++) {
  if (await creer.count()) await creer.first().click();
  await page.waitForTimeout(5000);
}
await page.waitForSelector('[data-atlas="envoyer-la-facture"]', { timeout: 90_000 });
await page.waitForLoadState("networkidle");
await page.waitForTimeout(3000);
await toilesEnImages(page);
await figer("facture");

await page.goto(`${BASE}/chantiers/${chantierId}/facture`, { waitUntil: "networkidle" });
await page.waitForSelector('[data-atlas="envoyer-la-facture"]', { timeout: 90_000 });
await page.locator('[data-atlas="envoyer-la-facture"]').click();
await page.waitForTimeout(4000);
await page.goto(`${BASE}/chantiers/${chantierId}/facture`, { waitUntil: "networkidle" });
await page.waitForTimeout(3000);
await toilesEnImages(page);
await figer("facture-envoyee");
await nav.close();

writeFileSync(`${S}/css.txt`, [...css].join("\n"));
for (const [nom, corpsFige] of Object.entries(etats)) writeFileSync(`${S}/${nom}.json`, JSON.stringify(corpsFige));
console.log("figé dans", S);
