import "./_cles-de-l-espace-posees";
import { tmpdir } from "node:os";
import path from "node:path";
import { writeFileSync } from "node:fs";
import { lancerNavigateur } from "./e2e-browser";
import { lireAllureDevis } from "../src/server/ai/services/lire-allure-devis";
import { formeLue, situationOrdinaire, type ColonneLue, type Partie } from "../src/lib/tableau-en-cases";

/**
 * LA CONSIGNE `tableau`, RELUE PAR UN VRAI MODÈLE (`ARCHITECTURE.md` §774).
 *
 * Une consigne de lecture ne se retouche pas sans la rejouer (§757) : celle de
 * la photo a gagné `tableau` le 27 décembre 2026, et la session qui l'a écrite
 * n'a pas pu la jouer (OpenAI répondait 429 dans le nuage).
 *
 * Trois devis INVENTÉS, dessinés ici (aucun papier de lui ni d'un fournisseur),
 * lus par `lireAllureDevis` telle que l'écran l'appelle, avec les clés de son
 * espace, puis rangés par `formeLue` comme « Photographier mon devis » le fait :
 *
 *     npx tsx scripts/eprouver-tableau-de-la-photo.mts
 *
 * Il paie trois lectures d'image. Les pages restent dans le dossier temporaire
 * (`cause-tableau-de-la-photo-*.png`) pour qu'on les regarde.
 */

const cases = (titres: readonly string[], largeurs: readonly number[]) =>
  `<table style="border-collapse:collapse;margin-top:14px" border="1" cellpadding="5"><tr>${titres.map((t, i) => `<th style="width:${largeurs[i]}px;font-size:11px">${t}</th>`).join("")}</tr><tr>${titres.map(() => "<td>&nbsp;</td>").join("")}</tr></table>`;
const page = (corps: string) => `<html><body style="margin:0;width:794px;height:1123px;font:12px Arial;color:#222;background:#fff">
<div style="padding:40px 50px"><div style="display:flex;justify-content:space-between"><div style="font:bold 22px Arial;color:#1d4e89">ARROSAGE MODÈLE</div>
<div style="width:240px">M. Exemple Fictif<br>4 allée Imaginaire<br>00000 Nulle-Part</div></div>${corps}</div></body></html>`;
const lignes = (titres: readonly string[], largeurs: readonly number[]) => `<table style="border-collapse:collapse;margin-top:18px;width:694px" border="1" cellpadding="5">
<tr style="background:#eee">${titres.map((t, i) => `<th style="width:${largeurs[i]}px;font-size:11px">${t}</th>`).join("")}</tr>
${["Tuyau goutte à goutte 16 mm", "Programmateur 4 voies", "Pose et réglage"].map((d) => `<tr>${titres.map((t) => `<td>${/^R[ée]f/.test(t) ? "TG16" : /D[ée]sign/.test(t) ? d : "12,00"}</td>`).join("")}</tr>`).join("")}</table>`;

type Lu = Partial<Record<Partie, readonly ColonneLue[]>> | null;
type Cas = { nom: string; html: string; attendu: (lu: Lu) => [boolean, string][] };
const titres = (lu: Lu, partie: Partie) => (lu?.[partie] ?? []).map((c) => c.titre);

const CAS: Cas[] = [
  {
    nom: "en-cases-avec-tva",
    html: page(
      `${cases(["N° devis", "Date", "Code client"], [120, 100, 120])}${lignes(["Réf.", "Désignation", "Qté", "P.U. HT", "Montant HT"], [70, 330, 60, 110, 124])}
<div style="display:flex;justify-content:space-between;margin-top:14px">${cases(["Base HT", "Taux", "Montant TVA"], [90, 60, 100])}${cases(["Total HT", "TVA", "Net à payer"], [90, 80, 110])}</div>`
    ),
    attendu: (lu) => {
      const forme = lu ? formeLue(lu, situationOrdinaire("assujettie")) : null;
      return [
        [lu !== null, "le devis en cases est lu comme un tableau"],
        [titres(lu, "lignes").length === 5, `cinq colonnes de lignes (${titres(lu, "lignes").join(" | ")})`],
        [/D[ée]signation/i.test(titres(lu, "lignes")[1] ?? ""), "la désignation, deuxième colonne, telle qu'écrite"],
        [titres(lu, "tva").length === 3, `la case TVA par taux lue (${titres(lu, "tva").join(" | ")})`],
        [titres(lu, "totaux").length === 3, `trois totaux (${titres(lu, "totaux").join(" | ")})`],
        [!!forme && forme.lignes.colonnes[0]?.donnee === "reference", "« Réf. » se range sous la référence"],
        [!!forme && forme.cases.colonnes.every((c) => c.titre !== "Code client" || c.donnee === null), "« Code client » n'est pas le numéro du devis"],
        [!(lu?.lignes ?? []).some((c) => /\d+,\d{2}|TG16|Tuyau/.test(c.titre)), "aucune ligne ni prix lus pour un intitulé"],
      ];
    },
  },
  {
    nom: "en-cases-sans-tva",
    html: page(`${lignes(["Désignation", "Quantité", "Prix unitaire", "Total"], [360, 90, 120, 124])}<div style="margin-top:14px;margin-left:auto;width:280px">${cases(["Total HT", "TVA 20 %", "Total TTC"], [80, 80, 90])}</div>`),
    attendu: (lu) => [
      [lu !== null, "lu comme un tableau"],
      [titres(lu, "tva").length === 0, "pas de case TVA par taux inventée"],
      [titres(lu, "lignes").length === 4, `quatre colonnes (${titres(lu, "lignes").join(" | ")})`],
    ],
  },
  {
    nom: "sans-cases",
    html: page(`<p style="margin-top:30px">Taille de haie, 25 m : 300,00 €</p><p>Évacuation des déchets : 60,00 €</p><p style="margin-top:20px"><b>Total TTC 432,00 €</b></p>`),
    attendu: (lu) => [[lu === null, "un devis sans colonnes tracées n'est pas un tableau"]],
  },
];

let echecs = 0;
const navigateur = await lancerNavigateur();
try {
  const onglet = await navigateur.newPage({ viewport: { width: 794, height: 1123 } });
  for (const c of CAS) {
    await onglet.setContent(c.html);
    const png = await onglet.screenshot();
    writeFileSync(path.join(tmpdir(), `cause-tableau-de-la-photo-${c.nom}.png`), png);
    const r = await lireAllureDevis(png.toString("base64"), "image/png");
    console.log(`\n=== ${c.nom} ===`);
    if (!r.ok) {
      echecs++;
      console.log(`  ✗ la lecture a échoué : ${r.raison}`);
      continue;
    }
    console.log("  tableau :", JSON.stringify(r.allure.tableau));
    for (const [ok, nom] of c.attendu(r.allure.tableau)) {
      if (!ok) echecs++;
      console.log(`  ${ok ? "✓" : "✗"} ${nom}`);
    }
  }
} finally {
  await navigateur.close();
}
console.log(echecs === 0 ? "\n✅ 0 échec" : `\n❌ ${echecs} échec(s)`);
process.exit(echecs === 0 ? 0 : 1);
