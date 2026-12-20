// Fige le VRAI écran Réglages, Notifications pour la planche « Les heures des
// rappels » (sa demande du 16 décembre 2026 : « je veux bien un réglage heure
// des rappels dans réglage notification, comme ça eux ils choisiront. Sinon
// par défaut tu peux laisser 20h 8h »).
//
// Deux états, peints par l'appli elle-même :
//   rien   : le réglage d'usine, seules les réponses de clients sonnent ;
//   sonne  : « Devis sans réponse » et « Facture impayée » allumés sur le
//            téléphone, par leurs vrais interrupteurs.
//
// Le téléphone doit être « Activé » pour que ces interrupteurs répondent. Un
// navigateur sans écran ne s'abonne à aucun service de notification : on lui
// fait dire qu'il est déjà abonné (permission accordée, un abonnement pris
// avec la clé de CE serveur), et l'appli redit cet abonnement au serveur comme
// elle le fait à chaque ouverture. Le serveur tourne donc avec une paire de
// clés VAPID de démonstration (VAPID_PUBLIC_KEY et VAPID_PRIVATE_KEY).
//
// Usage, sur une base de démonstration fraîche :
//   ATLAS_ADRESSE=http://localhost:3001 VAPID_PUBLIC_KEY=… node appli/scripts/heures-des-rappels/figer.mjs <dossier>
import { mkdirSync, writeFileSync } from "node:fs";
import { ouvrir, corps, feuilles, BASE } from "../../../scripts/planche-figee/figer.mjs";

const [dossier] = process.argv.slice(2);
const cle = process.env.VAPID_PUBLIC_KEY;
if (!dossier || !cle) throw new Error("Usage : VAPID_PUBLIC_KEY=… node appli/scripts/heures-des-rappels/figer.mjs <dossier>");
mkdirSync(`${dossier}/vu`, { recursive: true });

const { nav, contexte, page } = await ouvrir();
for (let essai = 0; essai < 3 && /documents-legaux|bienvenue/.test(page.url()); essai++) {
  const cases = page.locator('input[type="checkbox"]');
  for (let i = 0; i < (await cases.count()); i++) await cases.nth(i).check().catch(() => {});
  await page.getByRole("button", { name: /^accepter$|continuer|j'accepte|commencer/i }).click().catch(() => {});
  await page.waitForTimeout(1500);
}

await contexte.addInitScript((clePublique) => {
  const octets = (b64u) => {
    const b64 = b64u.replace(/-/g, "+").replace(/_/g, "/");
    return Uint8Array.from(atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4)), (c) => c.charCodeAt(0));
  };
  const enB64u = (o) => btoa(String.fromCharCode(...o)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const p256dh = new Uint8Array(65);
  crypto.getRandomValues(p256dh);
  p256dh[0] = 0x04;
  const auth = crypto.getRandomValues(new Uint8Array(16));
  const abonnement = {
    endpoint: "https://fcm.googleapis.com/fcm/send/planche-heures-des-rappels",
    options: { applicationServerKey: octets(clePublique).buffer },
    toJSON() {
      return { endpoint: this.endpoint, keys: { p256dh: enB64u(p256dh), auth: enB64u(auth) } };
    },
    unsubscribe: async () => true,
  };
  Object.defineProperty(Notification, "permission", { get: () => "granted" });
  const enregistrement = { pushManager: { getSubscription: async () => abonnement } };
  navigator.serviceWorker.getRegistration = async () => enregistrement;
}, cle);

const attendre = async () => {
  await page.goto(`${BASE}/reglages/notifications`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-atlas="sur-ce-telephone"][data-atlas-etat="allume"]', { timeout: 90000 });
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1500);
};

await attendre();
writeFileSync(`${dossier}/css.txt`, await feuilles(page, contexte));
const etats = {};
etats.rien = await corps(page, contexte);
await page.screenshot({ path: `${dossier}/vu/rien.png`, fullPage: true });

for (const nom of ["Devis sans réponse", "Facture impayée"]) {
  const bascule = page.getByRole("switch", { name: `Notification, ${nom}` });
  if ((await bascule.getAttribute("aria-checked")) !== "true") {
    await bascule.click();
    await page.waitForFunction((n) => document.querySelector(`[aria-label="Notification, ${n}"]`)?.getAttribute("aria-checked") === "true" && !document.querySelector(`[aria-label="Notification, ${n}"]`)?.disabled, nom);
  }
}
// Relu depuis le serveur : c'est ce que l'appli peint à la prochaine ouverture.
await attendre();
etats.sonne = await corps(page, contexte);
await page.screenshot({ path: `${dossier}/vu/sonne.png`, fullPage: true });

writeFileSync(`${dossier}/etats.json`, JSON.stringify(etats));
await nav.close();
console.log(`Figé dans ${dossier} : ${Object.keys(etats).join(", ")}`);
