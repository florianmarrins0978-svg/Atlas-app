import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { sansCommentaires } from "./_sans-commentaires";
import { casesDuTableau, debutDeTableau, estUneRangee } from "./_tableau-markdown.mjs";

/* =======================================================================
   LA POLITIQUE DE CONFIDENTIALITÉ DIT CE QUE DISENT LE CODE ET LE REGISTRE.

   La page publique (`confidentialite.html`) recopie deux tableaux du
   registre interne (`docs/RGPD.md`), qui cite le code. Une page HTML ne peut
   rien importer : la copie est la seule forme possible, et ce contrôle tient
   l'écart à zéro.

   **Sa demande du 28 décembre 2026 :** *« Corrige la page de
   Confidentialité »*, après que la fiche du registre sous le SIRET d'un
   client a ajouté deux destinataires (le registre des entreprises, VIES).
   La page n'en nommait qu'un sur dix-huit : elle datait du 8 septembre, et
   rien ne la tenait au code. Puis sa question, le même jour : *« Pas de
   doublon pas de rustine ? »* : les durées aussi étaient recopiées à la
   main, et la copie disait cinq ans pour un devis accepté quand le registre
   dit dix.

   **1. Les destinataires (article 5 et §3).** Toute adresse `https://`
   écrite en clair dans `src/server` ou `src/app/api`, hors commentaires,
   a son nom (`DESTINATAIRES`), qui doit se lire aux deux endroits. C'est là
   que le serveur parle au dehors : la politique de sécurité ne laisse le
   navigateur joindre que Sentry (`next.config.ts:36`, `connect-src`), qui a
   sa ligne. Les services posés par réglage, sans adresse écrite (Pennylane,
   Sentry, la connexion avec Google ou Apple, les notifications, l'hébergeur
   de la base et des fichiers), ont leur table (`PAR_REGLAGE`) : leur variable
   doit rester lue par le serveur. Un service neuf de cette sorte ne se voit
   pas tout seul : il s'y ajoute.

   **Ce que le téléphone ouvre lui-même**, sans le serveur : toute adresse
   `https://` écrite dans `src/lib`, `src/components` ou les écrans a sa
   place, chez les cartes qui reçoivent une adresse (`PAR_LE_TELEPHONE`, à
   nommer aux deux endroits) ou parmi les liens qui n'emportent rien
   (`SANS_DONNEE`). Le plan de la fiche d'un client y a été trouvé.

   **Ce qu'il ne voit pas** : les liens `sms:`, `mailto:` et `whatsapp:`, qui
   n'ont pas d'hôte, et l'usage que chaque écran fait d'une même adresse (le
   plan d'un client et l'itinéraire vers un chantier partent tous deux chez
   Google Maps). Leurs lignes de l'article 5 se tiennent à la main.

   **2. Les durées (article 6 et §4).** Chaque ligne du §4 a sa ligne à
   l'article 6, nommée pareil, avec les mêmes chiffres et le même état
   (✅, ⏳, ❌) ; et l'article 6 n'a aucune ligne que le §4 n'ait pas. Les
   mots autour des chiffres restent libres : la page parle au client, le
   registre à la session.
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
  "api-lannuaire.service-public.fr": "Annuaire de l'administration",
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
  DATABASE_URL: "Scaleway",
  STORAGE_S3_ENDPOINT: "Scaleway",
};

/** Les cartes que le téléphone ouvre avec une adresse de client ou de chantier, et leur nom aux deux endroits. */
const PAR_LE_TELEPHONE: Record<string, string> = {
  "maps.apple.com": "Plans d'Apple",
  "www.google.com": "Google Maps",
  "waze.com": "Waze",
};

/** Les liens que l'on fait lire, qui n'emportent rien de l'artisan ni de son client : ceux de la fiche de sécurité. */
const SANS_DONNEE = new Set([
  "www.reseaux-et-canalisations.ineris.fr",
  "entreprendre.service-public.gouv.fr",
  "www.jebalise.fr",
  "www.legifrance.gouv.fr",
  "ssa.msa.fr",
]);

/** Chaque nom à lire aux deux endroits. */
const NOMS = new Set([...Object.values(DESTINATAIRES), ...Object.values(PAR_REGLAGE), ...Object.values(PAR_LE_TELEPHONE)]);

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

/** Les manques du téléphone : une adresse ouverte sans place, une place qui n'est plus ouverte. */
function manquesDuTelephone(ouverts: Map<string, string>): string[] {
  const fautes: string[] = [];
  for (const [hote, ou] of ouverts) {
    if (!PAR_LE_TELEPHONE[hote] && !SANS_DONNEE.has(hote)) fautes.push(`${hote} (${ou}) s'ouvre depuis le téléphone : s'il reçoit une adresse ou un nom, l'écrire à l'article 5 et au §3 de docs/RGPD.md puis dans PAR_LE_TELEPHONE, sinon dans SANS_DONNEE`);
  }
  for (const hote of [...Object.keys(PAR_LE_TELEPHONE), ...SANS_DONNEE]) {
    if (!ouverts.has(hote)) fautes.push(`${hote} ne s'ouvre plus nulle part : retirer sa ligne d'ici`);
  }
  return fautes;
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
  for (const nom of NOMS) {
    for (const [endroit, texte] of Object.entries(endroits)) {
      if (!texte.toLowerCase().includes(nom.toLowerCase())) fautes.push(`« ${nom} » manque à ${endroit}`);
    }
  }
  return fautes;
}

/* ── Les durées ───────────────────────────────────────────────────────── */

type Duree = { donnee: string; reste: string; etat: string | null };

/** Un texte de page ou de registre, lu pareil : sans balise, sans gras, l'apostrophe droite, en minuscules. */
const aPlat = (t: string) =>
  t.replace(/<[^>]+>/g, " ").replace(/\*+/g, "").replace(/’/g, "'").replace(/&#8209;/g, "-").replace(/\s+/g, " ").trim().toLowerCase();
const ETAT = /[✅⏳❌]/u;
const UNITE: Record<string, string> = { h: "heure", heure: "heure", heures: "heure", min: "minute", minute: "minute", minutes: "minute", j: "jour", jour: "jour", jours: "jour", an: "an", ans: "an" };

/** Les durées chiffrées d'un texte, l'unité ramenée à un seul mot : « 24 h » et « 24 heures » se valent. */
function quantites(t: string): string[] {
  return [...t.matchAll(/(\d+)\s*(heures?|h|minutes?|min|jours?|j|ans?)(?![a-zà-ÿ])/g)].map((m) => `${m[1]} ${UNITE[m[2]]}`);
}

/** Les lignes des tableaux du §4, coupées comme la page du patron les coupe : la donnée (sans ce qui suit entre parenthèses), sa durée, son état. */
function dureesDuRegistre(section: string): Duree[] {
  const lignes = section.split("\n");
  const durees: Duree[] = [];
  for (let k = 0; k < lignes.length; k++) {
    if (!debutDeTableau(lignes, k)) continue;
    // L'en-tête et sa séparation passent ; les rangées suivent jusqu'au bout du tableau.
    for (k += 2; k < lignes.length && estUneRangee(lignes[k]); k++) {
      const cases: string[] = casesDuTableau(lignes[k]);
      durees.push({
        donnee: aPlat(cases[0]).replace(/\s*\([^)]*\)/g, "").trim(),
        reste: aPlat(cases[1] ?? ""),
        etat: cases.slice(2).join(" ").match(ETAT)?.[0] ?? null,
      });
    }
  }
  return durees;
}

/** Les lignes des tableaux de l'article 6 : la donnée, ce qui suit, l'état s'il est dit. */
function dureesDeLaPage(article: string): Duree[] {
  return [...article.matchAll(/<tr>([\s\S]*?)<\/tr>/g)]
    .map((m) => [...m[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((c) => c[1]))
    .filter((cases) => cases.length > 0)
    .map((cases) => ({ donnee: aPlat(cases[0]), reste: aPlat(cases.slice(1).join(" ")), etat: cases.join(" ").match(ETAT)?.[0] ?? null }));
}

/** Ce qui sépare l'article 6 du §4. */
function ecartsDesDurees(registre: Duree[], page: Duree[]): string[] {
  const ecarts: string[] = [];
  for (const r of registre) {
    const l = page.find((p) => p.donnee.includes(r.donnee));
    if (!l) {
      ecarts.push(`« ${r.donnee} » (docs/RGPD.md §4) manque à l'article 6`);
      continue;
    }
    for (const q of quantites(r.reste)) {
      if (!quantites(l.reste).includes(q)) ecarts.push(`« ${r.donnee} » : le registre dit ${q}, l'article 6 dit « ${l.reste.slice(0, 70)} »`);
    }
    if (r.etat && l.etat && r.etat !== l.etat) ecarts.push(`« ${r.donnee} » : le registre dit ${r.etat}, l'article 6 dit ${l.etat}`);
  }
  for (const l of page) {
    if (!registre.some((r) => l.donnee.includes(r.donnee))) ecarts.push(`« ${l.donnee} » (article 6) ne vient d'aucune ligne du §4 de docs/RGPD.md`);
  }
  return ecarts;
}

console.log("=== La politique de confidentialité suit le code et le registre ===\n");

const sources = ["src/server", "src/app/api"].flatMap((d) =>
  readdirSync(path.join(RACINE, d), { recursive: true, encoding: "utf8" })
    .filter((f) => /\.tsx?$/.test(f))
    .map((f) => ({ fichier: path.join(d, f), texte: readFileSync(path.join(RACINE, d, f), "utf8") }))
);
const appeles = hotesAppeles(sources);
const ecrans = ["src/lib", "src/components", "src/app"].flatMap((d) =>
  readdirSync(path.join(RACINE, d), { recursive: true, encoding: "utf8" })
    .filter((f) => /\.tsx?$/.test(f) && !path.join(d, f).startsWith(path.join("src", "app", "api")))
    .map((f) => ({ fichier: path.join(d, f), texte: readFileSync(path.join(RACINE, d, f), "utf8") }))
);
const ouverts = hotesAppeles(ecrans);
const reglagesMorts = Object.keys(PAR_REGLAGE).filter((v) => !sources.some((s) => sansCommentaires(s.texte).join("\n").includes(`"${v}"`) || s.texte.includes(`process.env.${v}`)));
const page = readFileSync(path.join(RACINE, "appli", "confidentialite.html"), "utf8");
const registre = readFileSync(path.join(RACINE, "docs", "RGPD.md"), "utf8");
// La page écrit l'apostrophe typographique, le registre la droite : un nom se lit pareil dans les deux.
const endroits = {
  "l'article 5 de confidentialite.html": entre(page, 'id="a5"', 'id="a6"', "confidentialite.html").replaceAll("’", "'"),
  "docs/RGPD.md §3": entre(registre, "## 3. Sous-traitants ultérieurs", "## 4. ", "docs/RGPD.md"),
};
const article6 = entre(page, 'id="a6"', 'id="a7"', "confidentialite.html");
const paragraphe4 = entre(registre, "## 4. ", "## 5. ", "docs/RGPD.md");
const dureesRegistre = dureesDuRegistre(paragraphe4);
const dureesPage = dureesDeLaPage(article6);

/* **Le contrôle sait échouer** (`CLAUDE.md` §5) : chaque écart est d'abord fabriqué. */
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
assert.deepEqual(quantites("24 h, puis 10 min, 180 j visés, 5 ans"), ["24 heure", "10 minute", "180 jour", "5 an"], "une durée du registre se lit mal");
const registreEssai = dureesDuRegistre("| Donnée | Durée | Où | État |\n|---|---|---|---|\n| Devis **accepté** | **10 ans** | `a \\| b` | ✅ |\n| Compte fermé | 30 j | ⏳ en attente |\n\nUn paragraphe | qui n'est pas un tableau |");
assert.deepEqual(registreEssai.map((r) => r.donnee), ["devis accepté", "compte fermé"], "l'en-tête, une barre échappée ou un paragraphe sont lus pour des lignes");
const pageEssai = (devis: string, etat: string) =>
  dureesDeLaPage(`<tr><td>Devis <b>accepté</b></td><td>${devis}</td></tr><tr><td>Compte fermé</td><td>30 jours</td><td>${etat}</td></tr>`);
assert.deepEqual(ecartsDesDurees(registreEssai, pageEssai("10 ans", "⏳ pas encore")), [], "deux tableaux d'accord sont pris en faute");
assert.ok(ecartsDesDurees(registreEssai, pageEssai("5 ans", "⏳")).some((e) => e.includes("10 an")), "cinq ans pour dix passe");
assert.ok(ecartsDesDurees(registreEssai, pageEssai("10 ans", "✅")).some((e) => e.includes("compte fermé")), "un état changé passe");
assert.ok(ecartsDesDurees(registreEssai.slice(1), pageEssai("10 ans", "⏳")).some((e) => e.includes("ne vient d'aucune")), "une ligne sans source passe");
const ouvertEssai = new Map([...ouverts, ["carte.nouvelle.fr", "src/app/essai.tsx:1"]]);
assert.ok(manquesDuTelephone(ouvertEssai).some((f) => f.startsWith("carte.nouvelle.fr")), "une carte neuve ouverte depuis le téléphone passe");
const sansWaze = new Map(ouverts);
sansWaze.delete("waze.com");
assert.ok(manquesDuTelephone(sansWaze).some((f) => f.startsWith("waze.com ne s'ouvre plus")), "une carte qui ne s'ouvre plus passe");
assert.ok(
  manques(appeles, { ...endroits, "l'article 5 de confidentialite.html": endroits["l'article 5 de confidentialite.html"].replace(/scaleway/gi, "") }).includes("« Scaleway » manque à l'article 5 de confidentialite.html"),
  "l'hébergeur retiré de la page passe"
);

// Un contrôle qui mesure zéro ne mesure rien : sans hôte ni durée lus, tout serait « déclaré ».
assert.ok(appeles.size >= 10, `seulement ${appeles.size} hôtes lus dans src/server : la lecture est cassée`);
assert.ok(ouverts.size >= 3, `seulement ${ouverts.size} adresses lues dans les écrans : la lecture est cassée`);
// Une page qui a moins de lignes que le registre est un écart, dit plus bas ; une page lue vide est une lecture cassée.
assert.ok(dureesRegistre.length >= 15 && dureesPage.length > 0, `${dureesRegistre.length} durées lues au registre, ${dureesPage.length} à la page : la lecture est cassée`);

const fautes = [
  ...manques(appeles, endroits),
  ...manquesDuTelephone(ouverts),
  ...reglagesMorts.map((v) => `${v} n'est plus lu par le serveur : retirer sa ligne de PAR_REGLAGE, et le destinataire s'il ne sert plus`),
  ...ecartsDesDurees(dureesRegistre, dureesPage),
];
for (const f of fautes) console.error(`❌ ${f}`);
if (fautes.length > 0) process.exit(1);

console.log(`✅ ${appeles.size} hôtes appelés, ${Object.keys(PAR_REGLAGE).length} services posés par réglage et ${Object.keys(PAR_LE_TELEPHONE).length} cartes ouvertes par le téléphone : ${NOMS.size} destinataires, nommés à l'article 5 et au §3 de docs/RGPD.md ; ${SANS_DONNEE.size} liens qui n'emportent rien.`);
console.log(`✅ ${dureesRegistre.length} durées du §4, chacune à l'article 6 avec ses chiffres et son état ; ${dureesPage.length} lignes à l'article 6, aucune sans source.`);
