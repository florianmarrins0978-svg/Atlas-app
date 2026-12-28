import "./_cles-de-l-espace-posees";
import { tmpdir } from "node:os";
import path from "node:path";
import { writeFileSync } from "node:fs";
import { lancerNavigateur } from "./e2e-browser";
import { lireAllureDevis } from "../src/server/ai/services/lire-allure-devis";
import { formeLue, situationOrdinaire, type ColonneLue, type Partie } from "../src/lib/tableau-en-cases";

/**
 * LA CONSIGNE `tableau`, RELUE PAR UN VRAI MODÈLE (`ARCHITECTURE.md` §786).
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
 * Depuis le même jour, chaque partie lue rend son cadre (« cadres »), que
 * l'étape « Lu » pose sur sa photo : il doit couvrir la partie dessinée.
 *
 * Depuis le 28 décembre 2026, une facture inventée aussi : sa photo donne à la
 * facture son tableau à elle (`ARCHITECTURE.md` §787), rangé à ses cases.
 *
 * Il paie quatre lectures d'image. Les pages restent dans le dossier temporaire
 * (`cause-tableau-de-la-photo-*.png`) pour qu'on les regarde.
 */

const cases = (titres: readonly string[], largeurs: readonly number[], partie: Partie = "cases") =>
  `<table data-partie="${partie}" style="border-collapse:collapse;margin-top:14px" border="1" cellpadding="5"><tr>${titres.map((t, i) => `<th style="width:${largeurs[i]}px;font-size:11px">${t}</th>`).join("")}</tr><tr>${titres.map(() => "<td>&nbsp;</td>").join("")}</tr></table>`;
const page = (corps: string) => `<html><body style="margin:0;width:794px;height:1123px;font:12px Arial;color:#222;background:#fff">
<div style="padding:40px 50px"><div style="display:flex;justify-content:space-between"><div style="font:bold 22px Arial;color:#1d4e89">ARROSAGE MODÈLE</div>
<div style="width:240px">M. Exemple Fictif<br>4 allée Imaginaire<br>00000 Nulle-Part</div></div>${corps}</div></body></html>`;
const lignes = (titres: readonly string[], largeurs: readonly number[]) => `<table data-partie="lignes" style="border-collapse:collapse;margin-top:18px;width:694px" border="1" cellpadding="5">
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
<div style="display:flex;justify-content:space-between;margin-top:14px">${cases(["Base HT", "Taux", "Montant TVA"], [90, 60, 100], "tva")}${cases(["Total HT", "TVA", "Net à payer"], [90, 80, 110], "totaux")}</div>`
    ),
    attendu: (lu) => {
      const forme = lu ? formeLue(lu, situationOrdinaire("assujettie", "devis")) : null;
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
    html: page(`${lignes(["Désignation", "Quantité", "Prix unitaire", "Total"], [360, 90, 120, 124])}<div style="margin-top:14px;margin-left:auto;width:280px">${cases(["Total HT", "TVA 20 %", "Total TTC"], [80, 80, 90], "totaux")}</div>`),
    attendu: (lu) => [
      [lu !== null, "lu comme un tableau"],
      [titres(lu, "tva").length === 0, "pas de case TVA par taux inventée"],
      [titres(lu, "lignes").length === 4, `quatre colonnes (${titres(lu, "lignes").join(" | ")})`],
    ],
  },
  {
    nom: "facture-en-cases",
    html: page(
      `<div style="font:bold 16px Arial;margin-top:16px">FACTURE</div>${cases(["N° facture", "Date", "Échéance"], [120, 100, 120])}${lignes(["Réf.", "Désignation", "Qté", "P.U. HT", "Montant HT"], [70, 330, 60, 110, 124])}
<div style="margin-top:14px;margin-left:auto;width:300px">${cases(["Total HT", "TVA", "Net à payer"], [90, 80, 110], "totaux")}</div>`
    ),
    attendu: (lu) => {
      const forme = lu ? formeLue(lu, situationOrdinaire("assujettie", "facture")) : null;
      const donnees = (partie: Partie) => (forme ? forme[partie].colonnes.map((c) => c.donnee) : []);
      return [
        [lu !== null, "la facture en cases est lue comme un tableau"],
        [titres(lu, "lignes").length === 5, `cinq colonnes de lignes (${titres(lu, "lignes").join(" | ")})`],
        [donnees("cases").includes("echeance"), `« Échéance » se range sous l'échéance (${donnees("cases").join(" | ")})`],
        [donnees("totaux").includes("net"), `« Net à payer » se range sous le net (${donnees("totaux").join(" | ")})`],
        [donnees("lignes")[0] === "reference", "« Réf. » se range sous la référence"],
      ];
    },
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
    console.log("  cadres :", JSON.stringify(r.allure.cadresDuTableau));
    // Où chaque partie est vraiment dessinée, en part de la page : l'étape « Lu »
    // l'encadre sur sa photo (`cadresDuTableau`, depuis le 27 décembre 2026).
    const dessinees = await onglet.evaluate(() =>
      Object.fromEntries(
        [...document.querySelectorAll<HTMLElement>("[data-partie]")].map((e) => {
          const b = e.getBoundingClientRect();
          return [e.dataset.partie!, [b.left / 794, b.top / 1123, b.right / 794, b.bottom / 1123]];
        })
      )
    );
    const cadres = Object.entries(dessinees).map(([partie, vrai]): [boolean, string] => {
      const lu = r.allure.cadresDuTableau[partie as Partie];
      if (!r.allure.tableau?.[partie as Partie]) return [true, `${partie} : non lue, rien à encadrer`];
      if (!lu) return [false, `${partie} : lue sans son cadre`];
      // Le cadre lu couvre au moins la moitié de la partie, et son milieu tombe dedans, à 3 % de page près.
      const [g, h, d, b] = vrai as number[];
      const commun = Math.max(0, Math.min(d!, lu[2]) - Math.max(g!, lu[0])) * Math.max(0, Math.min(b!, lu[3]) - Math.max(h!, lu[1]));
      const milieu = [(lu[0] + lu[2]) / 2, (lu[1] + lu[3]) / 2];
      const dedans = milieu[0]! >= g! - 0.03 && milieu[0]! <= d! + 0.03 && milieu[1]! >= h! - 0.03 && milieu[1]! <= b! + 0.03;
      return [commun >= 0.5 * (d! - g!) * (b! - h!) && dedans, `${partie} : encadrée là où elle est (${JSON.stringify(lu)} pour ${JSON.stringify(vrai)})`];
    });
    for (const [ok, nom] of [...c.attendu(r.allure.tableau), ...cadres]) {
      if (!ok) echecs++;
      console.log(`  ${ok ? "✓" : "✗"} ${nom}`);
    }
  }
} finally {
  await navigateur.close();
}
console.log(echecs === 0 ? "\n✅ 0 échec" : `\n❌ ${echecs} échec(s)`);
process.exit(echecs === 0 ? 0 : 1);
