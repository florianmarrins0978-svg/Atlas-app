/**
 * LE HAUT DE L'APPLI INSTALLÉE SUR IPHONE DESCEND SOUS LE FLOU DE L'HEURE.
 *
 * Sa capture du 6 décembre 2026 : le ruban « Essai gratuit » était illisible
 * sous l'heure. Depuis iOS 26, l'iPhone floute ce qui passe sous la barre
 * d'état d'une appli installée, et cette zone déborde la marge de sécurité.
 * Trois pages ouvertes depuis leur icône l'ont tranché : le ruban est net
 * 32 points sous la marge (`appli/essai-flou-c.html`), flou à 0 et 16.
 *
 * Ce contrôle tient la règle là où un navigateur de suite ne peut pas la voir
 * (Chromium n'est ni iOS ni installé) :
 * - la hauteur vit dans UNE variable, `--atlas-haut`, et l'iPhone installé
 *   seul y ajoute ses 32 points ;
 * - tout ce qui retranche la marge haute d'une hauteur d'écran lit cette même
 *   variable : sinon l'écran déborde de 32 points et la page se remet à
 *   défiler, ce qu'il a interdit le 31 août (« aucun scroll possible »).
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const css = readFileSync("src/app/globals.css", "utf8");
let echecs = 0;
function verifier(nom: string, ok: boolean, detail = "") {
  console.log(`${ok ? "✓" : "✗"} ${nom}${ok || !detail ? "" : `\n    ${detail}`}`);
  if (!ok) echecs++;
}

function sansCommentaires(texte: string): string {
  return texte.replace(/\/\*[\s\S]*?\*\//g, "");
}
const regles = sansCommentaires(css);

/** La hauteur par défaut, puis les 32 points de l'iPhone installé : la règle, écrite une fois. */
const HAUT_PAR_DEFAUT = /:root\s*\{[^}]*--atlas-haut:\s*env\(safe-area-inset-top\)/;
const HAUT_DE_L_IPHONE =
  /@media\s*\(display-mode:\s*standalone\)\s*\{\s*@supports\s*\(-webkit-touch-callout:\s*none\)\s*\{\s*:root\s*\{\s*--atlas-haut:\s*calc\(env\(safe-area-inset-top\)\s*\+\s*32px\)/;

verifier("la hauteur haute vit dans --atlas-haut, la marge de sécurité par défaut", HAUT_PAR_DEFAUT.test(regles));
verifier("l'iPhone installé seul y ajoute 32 points", HAUT_DE_L_IPHONE.test(regles));
verifier(
  "le corps de la page prend cette hauteur",
  /\nbody\s*\{[^}]*padding-top:\s*var\(--atlas-haut\)/.test(regles)
);

// Toute hauteur d'écran qui retranche la marge haute doit retrancher la même.
function fichiers(dossier: string): string[] {
  return readdirSync(dossier).flatMap((n) => {
    const p = join(dossier, n);
    return statSync(p).isDirectory() ? fichiers(p) : /\.(tsx?|css)$/.test(n) ? [p] : [];
  });
}
const fautifs = fichiers("src").filter((f) =>
  /100dvh[^;"\n]*env\(safe-area-inset-top\)/.test(sansCommentaires(readFileSync(f, "utf8")))
);
verifier(
  "aucune hauteur d'écran ne retranche encore la marge seule",
  fautifs.length === 0,
  fautifs.join(", ")
);

// **Une hauteur prise SOUS le bandeau du banc est prise dans le corps, donc
// sous sa marge haute — 7 décembre 2026.** Sa remarque : *« la première page
// chantier se déplace, le bandeau du haut peut remonter dans le flou »*. Le
// cadre de l'application retranchait le bandeau du banc de `100dvh`, et pas la
// marge haute que le corps porte au-dessus de lui : chaque écran qui tient dans
// l'écran dépassait de cette marge, et la page glissait d'autant sous le doigt.
// Zéro dans un navigateur, 91 points sur son iPhone installé, d'où un défaut que
// lui seul voyait.
// Le calcul se lit entier, parenthèses comprises : une expression régulière
// s'arrête à la parenthèse du premier `var(…)`, et prend alors pour fautif un
// calcul qui retranche bien la marge un peu plus loin.
function hauteursSousLeBandeau(texte: string): string[] {
  const source = sansCommentaires(texte);
  const calculs: string[] = [];
  for (let debut = source.indexOf("calc(100dvh"); debut !== -1; debut = source.indexOf("calc(100dvh", debut + 1)) {
    let profondeur = 0;
    let fin = debut;
    for (; fin < source.length; fin++) {
      if (source[fin] === "(") profondeur++;
      if (source[fin] === ")" && --profondeur === 0) break;
    }
    calculs.push(source.slice(debut, fin + 1));
  }
  return calculs.filter((c) => c.includes("--atlas-bandeau"));
}
const sansLaMarge = fichiers("src").flatMap((f) =>
  hauteursSousLeBandeau(readFileSync(f, "utf8"))
    .filter((c) => !c.includes("--atlas-haut"))
    .map((c) => `${f} : ${c}`)
);
verifier(
  "toute hauteur d'écran prise sous le bandeau retranche aussi la marge haute",
  sansLaMarge.length === 0,
  sansLaMarge.join("\n    ")
);
verifier(
  "le contrôle sait échouer : le cadre d'avant est repéré",
  hauteursSousLeBandeau(`style={{ minHeight: "calc(100dvh - var(--atlas-bandeau))" }}`).length === 1
);

// **Les deux pages légales, ouvertes depuis Réglages dans l'appli installée**
// (28 décembre 2026), ne chargent pas `globals.css` : elles en recopient la
// règle, et leur tête la lit. Sans elle, « Retour » passait sous l'heure.
function ecartsAuHaut(page: string): string[] {
  const style = sansCommentaires(page.match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? "");
  const ecarts: string[] = [];
  if (!HAUT_PAR_DEFAUT.test(style)) ecarts.push("--atlas-haut par défaut");
  if (!HAUT_DE_L_IPHONE.test(style)) ecarts.push("les 32 points de l'iPhone installé");
  if (!/\bheader\s*\{[^}]*padding:\s*calc\(var\(--atlas-haut\)/.test(style)) ecarts.push("la tête qui lit --atlas-haut");
  return ecarts;
}
const PAGES_FIXES = ["public/conditions-utilisation.html", "public/confidentialite.html"];
const pagesSousLeFlou = PAGES_FIXES.flatMap((f) => ecartsAuHaut(readFileSync(f, "utf8")).map((e) => `${f} : ${e}`));
verifier("les deux pages légales recopient la règle de l'appli, et leur tête la lit", pagesSousLeFlou.length === 0, pagesSousLeFlou.join("\n    "));
verifier(
  "le contrôle sait échouer : une page qui garde sa marge à elle est refusée",
  ecartsAuHaut("<style>header{padding:calc(30px + env(safe-area-inset-top, 0px)) 0 26px}</style>").length === 3
);

// Le contrôle sait échouer : l'ancienne règle du corps est refusée.
verifier(
  "le contrôle sait échouer : l'ancien corps n'est pas pris pour le nouveau",
  !/\nbody\s*\{[^}]*padding-top:\s*var\(--atlas-haut\)/.test("\nbody {\n  padding-top: env(safe-area-inset-top);\n}")
);

console.log(echecs === 0 ? "\nLe haut sous le flou — 0 échec." : `\n${echecs} échec(s).`);
process.exit(echecs === 0 ? 0 : 1);
