import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { sansCommentaires } from "./_sans-commentaires";

/* =======================================================================
   CHAQUE SERVICE QUE LE SERVEUR APPELLE EST NOMMÉ À SES DEUX ENDROITS :
   l'article 5 de la politique de confidentialité (`confidentialite.html`),
   et le registre interne (`docs/RGPD.md` §3, l'annexe du contrat de
   sous-traitance).

   **Sa demande du 28 décembre 2026 :** *« Corrige la page de
   Confidentialité »*, après que la fiche du registre sous le SIRET d'un
   client a ajouté deux destinataires (le registre des entreprises, VIES).
   La page n'en nommait qu'un sur treize : elle datait du 8 septembre, et
   rien ne la tenait au code. Stripe, Google Agenda, iCloud, la banque,
   l'Urssaf et l'IGN recevaient des données sans y être écrits.

   **Ce qui se lit dans le code** : toute adresse `https://` écrite en clair
   dans `src/server` ou `src/app/api`, hors commentaires. C'est là que le
   serveur parle au dehors : la politique de sécurité ne laisse le navigateur
   joindre que Sentry (`next.config.ts:36`, `connect-src`), qui a sa ligne.

   **Ce qui se lit à part : les services posés par réglage**, sans adresse
   écrite (Pennylane, Sentry, la connexion avec Google ou Apple, les
   notifications). Leur variable doit rester lue par le serveur,
   et leur nom écrit aux deux endroits (`PAR_REGLAGE`). Un service neuf de
   cette sorte ne se voit pas tout seul : il s'ajoute à `PAR_REGLAGE`. La
   base, le stockage S3 et Redis, sans fournisseur choisi, gardent leur ligne
   « à choisir » à la main.

   **Ce qu'il ne voit pas** : ce que le téléphone ouvre lui-même, sans le
   serveur (le lien `sms:`, `mailto:` ou WhatsApp vers le client, les cartes
   de l'itinéraire). Leur ligne de l'article 5 se tient à la main.
   ======================================================================= */

const RACINE = path.join(__dirname, "..");

/** L'hôte appelé, et le nom qui doit se lire à ses deux endroits. */
const DESTINATAIRES: Record<string, string> = {
  "api.anthropic.com": "Anthropic",
  "api.openai.com": "OpenAI",
  "api.brevo.com": "Brevo",
  "api.stripe.com": "Stripe",
  "accounts.google.com": "Google Agenda",
  "oauth2.googleapis.com": "Google Agenda",
  "www.googleapis.com": "Google Agenda",
  "caldav.icloud.com": "iCloud",
  "api.enablebanking.com": "Enable Banking",
  "api-adresse.data.gouv.fr": "Base Adresse Nationale",
  "geo.api.gouv.fr": "Découpage administratif",
  "recherche-entreprises.api.gouv.fr": "Recherche d'entreprises",
  "ec.europa.eu": "VIES",
  "data.geopf.fr": "Géoplateforme",
  "api.urssaf.fr": "Urssaf",
};

/** La variable qui branche un service sans adresse écrite, et le nom qui doit se lire à ses deux endroits. */
const PAR_REGLAGE: Record<string, string> = {
  ATLAS_PENNYLANE_FLUX_URL: "Pennylane",
  SENTRY_DSN: "Sentry",
  AUTH_GOOGLE_ID: "Connexion avec Google",
  AUTH_APPLE_ID: "Connexion avec Apple",
  VAPID_PUBLIC_KEY: "service de notification",
};

const ADRESSE = /["'`]https:\/\/([a-z0-9.-]+)/g;

/** Chaque hôte appelé, avec le premier `fichier:ligne` qui l'écrit. */
function hotesAppeles(sources: { fichier: string; texte: string }[]): Map<string, string> {
  const vus = new Map<string, string>();
  for (const { fichier, texte } of sources) {
    sansCommentaires(texte).forEach((ligne, i) => {
      for (const m of ligne.matchAll(ADRESSE)) {
        if (!vus.has(m[1])) vus.set(m[1], `${fichier}:${i + 1}`);
      }
    });
  }
  return vus;
}

/** Le passage d'un texte entre deux repères, le premier inclus. */
function entre(texte: string, debut: string, fin: string, nom: string): string {
  const a = texte.indexOf(debut);
  const b = texte.indexOf(fin, a + debut.length);
  assert.ok(a >= 0 && b > a, `${nom} : les repères « ${debut} » et « ${fin} » sont introuvables`);
  return texte.slice(a, b);
}

/** Les manques : un hôte appelé sans destinataire, un destinataire qui n'est plus appelé, un nom absent. */
function manques(appeles: Map<string, string>, endroits: Record<string, string>): string[] {
  const fautes: string[] = [];
  for (const [hote, ou] of appeles) {
    if (!DESTINATAIRES[hote]) fautes.push(`${hote} (${ou}) reçoit des données et n'est déclaré nulle part : l'écrire à l'article 5 et au §3 de docs/RGPD.md, puis ici`);
  }
  for (const hote of Object.keys(DESTINATAIRES)) {
    if (!appeles.has(hote)) fautes.push(`${hote} n'est plus appelé par le serveur : retirer sa ligne d'ici, et le destinataire s'il n'a plus d'autre hôte`);
  }
  for (const nom of new Set([...Object.values(DESTINATAIRES), ...Object.values(PAR_REGLAGE)])) {
    for (const [endroit, texte] of Object.entries(endroits)) {
      if (!texte.toLowerCase().includes(nom.toLowerCase())) fautes.push(`« ${nom} » manque à ${endroit}`);
    }
  }
  return fautes;
}

console.log("=== Chaque service appelé est déclaré ===\n");

const sources = ["src/server", "src/app/api"].flatMap((d) =>
  readdirSync(path.join(RACINE, d), { recursive: true, encoding: "utf8" })
    .filter((f) => /\.tsx?$/.test(f))
    .map((f) => ({ fichier: path.join(d, f), texte: readFileSync(path.join(RACINE, d, f), "utf8") }))
);
const appeles = hotesAppeles(sources);
const reglagesMorts = Object.keys(PAR_REGLAGE).filter((v) => !sources.some((s) => sansCommentaires(s.texte).join("\n").includes(`"${v}"`) || s.texte.includes(`process.env.${v}`)));
const page = readFileSync(path.join(RACINE, "appli", "confidentialite.html"), "utf8");
const registre = readFileSync(path.join(RACINE, "docs", "RGPD.md"), "utf8");
// La page écrit l'apostrophe typographique, le registre la droite : un nom se lit pareil dans les deux.
const endroits = {
  "l'article 5 de confidentialite.html": entre(page, 'id="a5"', 'id="a6"', "confidentialite.html").replaceAll("’", "'"),
  "docs/RGPD.md §3": entre(registre, "## 3. Sous-traitants ultérieurs", "## 4. ", "docs/RGPD.md"),
};

/* **Le contrôle sait échouer** (`CLAUDE.md` §5), sur les trois manques. */
const essai = hotesAppeles([{ fichier: "essai.ts", texte: 'const A = "https://api.nouveau.fr/v1";\n// "https://dans.un-commentaire.fr"' }]);
assert.deepEqual([...essai.keys()], ["api.nouveau.fr"], "une adresse en clair n'est pas lue, ou un commentaire l'est");
assert.ok(manques(new Map([...appeles, ...essai]), endroits).some((f) => f.startsWith("api.nouveau.fr")), "un service neuf passe sans être déclaré");
const sansStripe = new Map(appeles);
sansStripe.delete("api.stripe.com");
assert.ok(manques(sansStripe, endroits).some((f) => f.startsWith("api.stripe.com n'est plus")), "un destinataire mort passe");
assert.ok(
  manques(appeles, { ...endroits, "docs/RGPD.md §3": endroits["docs/RGPD.md §3"].replace(/brevo/gi, "") }).includes("« Brevo » manque à docs/RGPD.md §3"),
  "un nom retiré du registre passe"
);

// Un contrôle qui mesure zéro ne mesure rien : sans hôte lu, tout serait « déclaré ».
assert.ok(appeles.size >= 10, `seulement ${appeles.size} hôtes lus dans src/server : la lecture est cassée`);

const fautes = [
  ...manques(appeles, endroits),
  ...reglagesMorts.map((v) => `${v} n'est plus lu par le serveur : retirer sa ligne de PAR_REGLAGE, et le destinataire s'il ne sert plus`),
];
for (const f of fautes) console.error(`❌ ${f}`);
if (fautes.length > 0) process.exit(1);

console.log(`✅ ${appeles.size} hôtes appelés et ${Object.keys(PAR_REGLAGE).length} services posés par réglage, ${new Set([...Object.values(DESTINATAIRES), ...Object.values(PAR_REGLAGE)]).size} destinataires, nommés à l'article 5 et au §3 de docs/RGPD.md.`);
