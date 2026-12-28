import "./_cles-de-l-espace-posees";
import { tmpdir } from "node:os";
import path from "node:path";
import { writeFileSync } from "node:fs";
import { lancerNavigateur } from "./e2e-browser";
import { lireAllureDevis } from "../src/server/ai/services/lire-allure-devis";
import { normaliserEnMots } from "../src/lib/recherche-client";

/**
 * LA CONSIGNE `phrases`, RELUE PAR UN VRAI MODÈLE (`ARCHITECTURE.md` §780).
 *
 * Une consigne de lecture ne se retouche pas sans la rejouer (§757) : celle de
 * la photo a perdu `pied` et gagné `phrases` le 27 décembre 2026, et la session
 * qui l'a écrite n'a pas pu la jouer (crédit OpenAI du nuage épuisé, un 429).
 *
 * Trois devis INVENTÉS, dessinés ici (aucun papier de lui ni d'un fournisseur),
 * lus par `lireAllureDevis` telle que l'écran l'appelle, avec les clés de son
 * espace :
 *
 *     npx tsx scripts/eprouver-phrases-de-la-photo.mts
 *
 * Il paie trois lectures d'image. Les pages restent dans le dossier temporaire
 * (`cause-phrases-de-la-photo-*.png`) pour qu'on les regarde.
 */

const ligne = (d: string, q: string, p: string) => `<tr><td>${d}</td><td>${q}</td><td>${p}</td></tr>`;
const devis = (tete: string, sous: string, pied: string) => `<html><body style="margin:0;width:794px;height:1123px;font:13px Arial;color:#222;position:relative;background:#fff">
<div style="padding:40px 50px">${tete}
<div style="margin-top:30px;display:flex;justify-content:space-between"><div><b>DEVIS N° D-2041</b><br>Date : 12/11/2026</div>
<div style="border:1px solid #999;padding:10px;width:240px">Client<br><b>M. Exemple Fictif</b><br>4 allée Imaginaire<br>00000 Nulle-Part</div></div>
<table style="margin-top:30px;width:100%;border-collapse:collapse" border="1" cellpadding="6"><tr style="background:#eee"><th>Désignation</th><th>Qté</th><th>Total HT</th></tr>
${ligne("Tuyau goutte à goutte 16 mm", "100", "80,00")}${ligne("Programmateur 4 voies", "1", "120,00")}${ligne("Électrovanne 24 V", "4", "140,00")}${ligne("Pose et réglage", "6", "270,00")}</table>
${sous}
<div style="margin-top:20px;margin-left:auto;width:250px;border:1px solid #999;padding:8px">Total HT 610,00 €<br>TVA 20 % 122,00 €<br><b>Total TTC 732,00 €</b></div>
</div><div style="position:absolute;bottom:30px;left:0;right:0;text-align:center;font-size:10px;color:#666">${pied}</div></body></html>`;

type Lue = { valeur: string; cadre: readonly number[]; couleur: string | null };
type Cas = { nom: string; html: string; attendu: (phrases: readonly Lue[], reserves: readonly string[]) => [boolean, string][] };
const lue = (phrases: readonly Lue[], mots: string) => phrases.find((p) => normaliserEnMots(p.valeur) === normaliserEnMots(mots));
const milieu = (p: Lue | undefined) => (p ? (p.cadre[1] + p.cadre[3]) / 2 : NaN);

const CAS: Cas[] = [
  {
    nom: "verte-sous-les-lignes",
    html: devis(
      `<div style="font:bold 22px Arial;color:#1d4e89">IRRIGA SUD</div>`,
      `<p style="margin-top:16px;text-align:center;color:#2e7d32;font-weight:bold">Livraison offerte dès 500 € d'achat</p>`,
      "Page 1/1"
    ),
    attendu: (phrases) => {
      const verte = lue(phrases, "Livraison offerte dès 500 € d'achat");
      return [
        [!!verte, "la phrase verte est lue"],
        [milieu(verte) > 0.5, "sous les lignes, dans la moitié basse"],
        [!!verte?.couleur && /^#[0-9a-f]{6}$/i.test(verte.couleur), "avec sa couleur"],
        [!lue(phrases, "Page 1/1"), "le numéro de page n'est pas une phrase"],
        [!lue(phrases, "IRRIGA SUD"), "le nom de l'entreprise n'est pas une phrase"],
      ];
    },
  },
  {
    nom: "slogan-et-siret",
    html: devis(
      `<div style="font:bold 22px Arial;color:#6b2fa0">JARDINS FICTIFS</div><div style="font-style:italic;color:#c0392b">Votre jardin, notre passion</div>`,
      "",
      "SARL Jardins Fictifs, 1 rue Inventée 00000 Nulle-Part, SIRET 000 000 000 00000"
    ),
    attendu: (phrases, reserves) => {
      const slogan = lue(phrases, "Votre jardin, notre passion");
      return [
        [!!slogan, "le slogan est lu"],
        [milieu(slogan) < 0.3, "en haut, dans l'en-tête"],
        [!phrases.some((p) => /SIRET/i.test(p.valeur)), "la ligne du SIRET n'est pas posée"],
        [!phrases.some((p) => /SIRET/i.test(p.valeur)) || reserves.some((r) => /coordonnées/.test(r)), "si le modèle l'a rendue, le refus se dit"],
      ];
    },
  },
  {
    nom: "sans-phrase",
    html: devis(`<div style="font:bold 22px Arial">ARROSAGE MODÈLE</div>`, "", ""),
    attendu: (phrases) => [[phrases.length === 0, `aucune phrase inventée (${phrases.map((p) => p.valeur).join(" | ")})`]],
  },
];

let echecs = 0;
const navigateur = await lancerNavigateur();
try {
  const page = await navigateur.newPage({ viewport: { width: 794, height: 1123 } });
  for (const c of CAS) {
    await page.setContent(c.html);
    const png = await page.screenshot();
    writeFileSync(path.join(tmpdir(), `cause-phrases-de-la-photo-${c.nom}.png`), png);
    const r = await lireAllureDevis(png.toString("base64"), "image/png");
    console.log(`\n=== ${c.nom} ===`);
    if (!r.ok) {
      echecs++;
      console.log(`  ✗ la lecture a échoué : ${r.raison}`);
      continue;
    }
    console.log("  phrases :", JSON.stringify(r.allure.phrases.map((p) => [p.valeur, p.cadre.map((n) => +n.toFixed(2)), p.couleur])));
    console.log("  réserves :", JSON.stringify(r.allure.reserves));
    for (const [ok, nom] of c.attendu(r.allure.phrases, r.allure.reserves)) {
      if (!ok) echecs++;
      console.log(`  ${ok ? "✓" : "✗"} ${nom}`);
    }
  }
} finally {
  await navigateur.close();
}
console.log(echecs === 0 ? "\n✅ 0 échec" : `\n❌ ${echecs} échec(s)`);
process.exit(echecs === 0 ? 0 : 1);
