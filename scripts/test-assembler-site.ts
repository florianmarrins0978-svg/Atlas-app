/**
 * Le site de cause.fr, tel que `scripts/assembler-site.mjs` le pose.
 *
 * Trois choses, et chacune doit savoir échouer :
 *   1. le site assemblé n'a aucun trou (un lien vers un fichier absent) ;
 *   2. l'assembleur VOIT un trou quand on en fait un, et une police de Google ;
 *   3. la page du site ne porte plus ce qui n'était vrai que d'une planche
 *      (« Maquette : … », « Ici s'ouvrira … », un contact « à compléter »),
 *      et l'essai mène à la vraie création de compte.
 *
 *   npx tsx scripts/test-assembler-site.ts
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { trousDuSite } from "./assembler-site.mjs";

let echecs = 0;
function ok(nom: string, vrai: boolean, detail = "") {
  console.log(`${vrai ? "✅" : "❌"} ${nom}${vrai || !detail ? "" : ` : ${detail}`}`);
  if (!vrai) echecs++;
}

const dossier = fs.mkdtempSync(path.join(os.tmpdir(), "site-cause-"));
try {
  execFileSync("node", [path.join(import.meta.dirname, "assembler-site.mjs"), dossier], { stdio: "pipe" });
  const trous = trousDuSite(dossier);
  ok("le site assemblé n'a aucun trou", trous.length === 0, trous.join(" ; "));
  ok("aucune planche n'y entre", !fs.existsSync(path.join(dossier, "cause.html")) && !fs.existsSync(path.join(dossier, "essais.html")));

  const page = path.join(dossier, "cause-2-visite.html");
  const html = fs.readFileSync(page, "utf8");

  // Un trou fait exprès : la première image de la page disparaît.
  const image = /src="(images\/[^"]+\.jpg)"/.exec(html)?.[1];
  ok("la page a des images à éprouver", Boolean(image));
  if (image) {
    fs.renameSync(path.join(dossier, image), path.join(dossier, `${image}.cache`));
    ok("l'assembleur voit une image absente", trousDuSite(dossier).some((t) => t.includes(image)));
    fs.renameSync(path.join(dossier, `${image}.cache`), path.join(dossier, image));
  }
  fs.writeFileSync(page, html.replace("</head>", '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=X">\n</head>'));
  ok("l'assembleur voit une police tirée de Google", trousDuSite(dossier).some((t) => t.includes("Google")));
  fs.writeFileSync(page, html);

  const contact = html.slice(html.indexOf('id="contact"'), html.indexOf("</section>", html.indexOf('id="contact"')));
  ok("le contact ne porte plus « à compléter »", contact.length > 0 && !contact.includes("à compléter"));
  ok("plus aucun « Maquette : » ni « Ici s'ouvrira »", !/Maquette :|Ici s'ouvrira/.test(html));
  ok("l'essai mène à la vraie création de compte", html.includes('href="https://app.cause.fr/creer-un-compte"'));
  ok("plus aucun paiement dessiné (la carte se donne dans l'appli)", !html.includes("place-stripe") && !html.includes("data-suite"));
} finally {
  fs.rmSync(dossier, { recursive: true, force: true });
}

if (echecs) {
  console.error(`\n${echecs} contrôle(s) en échec.`);
  process.exit(1);
}
console.log("\nLe site de cause.fr est complet.");
