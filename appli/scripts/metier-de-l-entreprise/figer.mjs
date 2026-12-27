// Fige les vrais écrans de la planche `appli/soignee/metier-de-l-entreprise.html`.
// Sa réponse du 27 décembre 2026, devant la ligne « Ajouter son hivernage » qui
// paraît chez tout artisan : « Faut la réserver au paysagiste et élagueur mais
// comment faire ? », puis « Oui pour le jardinier 2 oui » (le jardinier l'a
// aussi ; un compte qui n'a pas encore répondu la garde).
//
// Sa réponse suivante, devant la planche : « Mets-le à la création du compte et
// mets un bandeau déroulant avec paysagiste, élagueur, jardinier et tu mets
// tous les autres métiers artisans. Tu les nommes tous. »
//
// Trois écrans, JOUÉS et non redessinés :
//   • la création d'un compte, question après question, jusqu'aux moyens de
//     paiement : le compte n'est PAS créé (on s'arrête avant « Créer mon
//     compte »), rien n'est écrit en base ;
//   • Mon entreprise, dans Réglages, sur le compte de démonstration ;
//   • la fiche d'un client du jeu de démonstration, qui porte la ligne de son
//     hivernage (le code de la branche `claude/laughing-gauss-tl77wv`, pas
//     encore sur `main` : le serveur doit tourner sur elle).
// Usage, serveur lancé sur une base fraîchement semée :
//   ATLAS_ADRESSE=http://localhost:3000 node appli/scripts/metier-de-l-entreprise/figer.mjs <dossier>
import { mkdirSync, writeFileSync } from "node:fs";
import { lancer, ouvrir, feuilles, corps, BASE } from "../../../scripts/planche-figee/figer.mjs";

const S = process.argv[2];
if (!S) throw new Error("Usage : node figer.mjs <dossier>");
mkdirSync(S, { recursive: true });

// Les réponses, inventées (aucune vraie personne, aucun vrai SIRET). Le
// téléphone est dans la tranche que l'Arcep réserve à la fiction.
const CHAMPS = {
  prenom: "Jean",
  nom: "Moreau",
  email: `jean.moreau.${Date.now().toString(36)}@exemple.fr`,
  mdp: "Essai-Cause-2026",
  confirm: "Essai-Cause-2026",
  tel: "06 39 98 00 00",
  emailPro: "contact@moreau-paysage.fr",
  entreprise: "Moreau Paysage",
  adresse: "12 rue des Lilas, 78000 Versailles",
};
// Pour une question à choix, le début du mot du choix.
const CHOIX = [
  [/identité/, "Monsieur"],
  [/forme juridique/, "EI"],
  [/Facturez/, "Non"],
];

// Chaque feuille de style une fois : treize écrans en partagent deux, et la
// planche les recopiait treize fois (3 Mo).
let css = "";
const feuillesVues = new Set();
const ecrire = async (page, contexte, nom) => {
  await page.waitForTimeout(600);
  const f = await feuilles(page, contexte);
  if (!feuillesVues.has(f)) {
    feuillesVues.add(f);
    css += "\n" + f;
  }
  writeFileSync(`${S}/${nom}.json`, JSON.stringify(await corps(page, contexte)));
  writeFileSync(`${S}/${nom}.txt`, await page.locator("body").innerText());
  console.log("figé", nom);
};

// 1. LA CRÉATION D'UN COMPTE, jusqu'aux moyens de paiement.
{
  const nav = await lancer();
  try {
    const contexte = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    const page = await contexte.newPage();
    const question = () =>
      page.evaluate(() => {
        const t = [...document.querySelectorAll("h1, h2, legend, label, p")].filter(
          (e) => (e.offsetParent && /\?$/.test(e.innerText.trim())) || /photo|mot de passe/i.test(e.innerText)
        );
        return (t[0]?.innerText || "").trim();
      });
    const visibles = () =>
      page.evaluate(() => [...document.querySelectorAll("button, a")].filter((e) => e.offsetParent).map((e) => (e.innerText || "").replace(/\s+/g, " ").trim()));
    const bouton = (debut) => page.locator("button:visible").filter({ hasText: new RegExp(`^\\s*${debut}`) }).first();

    await page.goto(`${BASE}/creer-un-compte`, { waitUntil: "networkidle" });
    await page.waitForTimeout(800);
    for (let n = 0; n < 30; n++) {
      const q = await question();
      const mots = await visibles();
      const noms = await page.evaluate(() => [...document.querySelectorAll("input")].filter((e) => e.offsetParent && e.type !== "file").map((e) => e.name));
      for (const nomChamp of noms) if (CHAMPS[nomChamp] !== undefined) await page.fill(`input[name="${nomChamp}"]`, CHAMPS[nomChamp]);
      console.log(`écran ${n} « ${q} » boutons=${mots.filter((m) => m.length < 40).join(" / ")}`);
      await ecrire(page, contexte, `creation-${String(n).padStart(2, "0")}`);
      // Les moyens de paiement : la dernière question qu'il faut, rien ne se crée.
      if (/moyens de paiement/.test(q)) break;
      const choix = CHOIX.find(([motif]) => motif.test(q));
      const aContinuer = mots.some((m) => /^Continuer$/.test(m));
      const avant = await page.evaluate(() => document.body.innerText);
      if (choix) {
        await bouton(choix[1]).click();
        await page.waitForTimeout(250);
        if (aContinuer) await bouton("Continuer").click();
      } else if (aContinuer) await bouton("Continuer").click();
      else if (mots.includes("Passer")) await bouton("Passer").click();
      else throw new Error(`Écran sans issue connue : « ${q} »`);
      await page.waitForTimeout(600);
      if ((await page.evaluate(() => document.body.innerText)) === avant) {
        throw new Error(`Rien n'a bougé après « ${q} » : ${(await page.evaluate(() => document.body.innerText.slice(0, 300))).replace(/\s+/g, " ")}`);
      }
    }
  } finally {
    await nav.close();
  }
}

// 2. MON ENTREPRISE, puis 3. LA FICHE D'UN CLIENT, sur le compte de démonstration.
{
  const { nav, contexte, page } = await ouvrir();
  try {
    await page.goto(`${BASE}/reglages/identite`, { waitUntil: "networkidle" });
    await page.getByText("Nom de l'entreprise").first().waitFor({ timeout: 60000 });
    await ecrire(page, contexte, "mon-entreprise");
    // Le bandeau déroulant de la forme juridique, ouvert : sa demande du
    // 14 août 2026, et le modèle de celui du métier (sa réponse du 27 décembre :
    // « mets un bandeau déroulant »). Ouvert à la main, puis refermé sans rien
    // choisir : rien n'est écrit.
    const formeJuridique = page.locator('button[aria-expanded]', { has: page.locator("text=/SASU|EI|EURL|SAS/") }).first();
    await formeJuridique.click();
    await page.locator('button[aria-expanded="true"]').first().waitFor({ timeout: 10000 });
    await ecrire(page, contexte, "mon-entreprise-deroulant");
    await formeJuridique.click();

    // Un client qui a un devis, et dont rien ne dit encore l'arrosage : sa fiche
    // porte la ligne seule, sans carte.
    const CLIENT = "M. Faucher";
    await page.goto(`${BASE}/clients`, { waitUntil: "networkidle" });
    const href = await page.locator('a[href^="/clients/"]', { hasText: CLIENT }).first().getAttribute("href");
    await page.goto(`${BASE}${href.split("?")[0]}`, { waitUntil: "networkidle" });
    await page.locator('[data-atlas="porte-hivernage"]').waitFor({ timeout: 60000 });
    if (await page.locator('[data-atlas="question-arrosage"], [data-atlas="question-hivernage"], [data-atlas="arrosage-a-hiverner"]').count()) {
      throw new Error(`${CLIENT} dit déjà quelque chose de son arrosage : semer une base fraîche avant de figer.`);
    }
    await ecrire(page, contexte, "fiche");
  } finally {
    await nav.close();
  }
}

writeFileSync(`${S}/css.txt`, css);
console.log(`Figé dans ${S}.`);
