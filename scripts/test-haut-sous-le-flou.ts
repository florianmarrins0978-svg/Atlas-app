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

verifier(
  "la hauteur haute vit dans --atlas-haut, la marge de sécurité par défaut",
  /:root\s*\{[^}]*--atlas-haut:\s*env\(safe-area-inset-top\)/.test(regles)
);
verifier(
  "l'iPhone installé seul y ajoute 32 points",
  /@media\s*\(display-mode:\s*standalone\)\s*\{\s*@supports\s*\(-webkit-touch-callout:\s*none\)\s*\{\s*:root\s*\{\s*--atlas-haut:\s*calc\(env\(safe-area-inset-top\)\s*\+\s*32px\)/.test(
    regles
  )
);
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

// Le contrôle sait échouer : l'ancienne règle du corps est refusée.
verifier(
  "le contrôle sait échouer : l'ancien corps n'est pas pris pour le nouveau",
  !/\nbody\s*\{[^}]*padding-top:\s*var\(--atlas-haut\)/.test("\nbody {\n  padding-top: env(safe-area-inset-top);\n}")
);

console.log(echecs === 0 ? "\nLe haut sous le flou — 0 échec." : `\n${echecs} échec(s).`);
process.exit(echecs === 0 ? 0 : 1);
