/*
  CE QUE COÛTE UN CHANGEMENT D'ÉCRAN, onglet par onglet.

  **Sa phrase du 7 décembre 2026 :** *« quand je clique pour passer de page en
  page, il y a presque une demi-seconde à chaque fois »*. Une lenteur ne se
  corrige pas au jugé : ce script existe pour que le chiffre soit REFAIT avant
  et après une correction, sur la même base et le même parcours.

  **Ce qu'il mesure.** Pour chaque onglet du bas : le temps du toucher à
  l'adresse changée, le temps de la réponse du serveur, le nombre d'allers vers
  la base, et les connexions ouvertes. Deux pauses : une courte, et une de
  douze secondes, au-delà de laquelle le pool de `pg` a refermé ses connexions
  (dix secondes par défaut), comme quand il lit un écran avant de toucher le
  suivant.

  **Ce qu'il ne mesure pas, et qu'il faut dire avec le chiffre.** Le réseau du
  téléphone, et le processeur d'en ligne (0,5 vCPU : `/bienvenue` y prend trois
  fois le temps d'ici). La base d'ici est à côté du serveur : un aller n'y coûte
  rien. Pour le faire payer comme en ligne, servir l'appli à travers
  `scripts/relais-latence-base.mjs`.

  **Ce qu'il lui faut.** La version bâtie servie (`next start`), la base de
  démonstration, et la journalisation des requêtes de PostgreSQL :

      ALTER SYSTEM SET log_min_duration_statement = 0;
      ALTER SYSTEM SET log_connections = on;
      ALTER SYSTEM SET log_line_prefix = '%m [%p] %u ';
      SELECT pg_reload_conf();

      npx tsx scripts/mesurer-changement-d-ecran.mts

  Sans lignes dans le journal, il refuse de conclure : un compte de zéro aller
  n'est pas une base rapide, c'est une mesure impossible (`CLAUDE.md` §5).
*/
import fs from "node:fs";
import { lancerNavigateur } from "./e2e-browser";
import { ADRESSE } from "./_adresse";

const JOURNAL = process.env.JOURNAL_PG ?? "/tmp/atlas-pgdata/log";
const CIBLES = ["/planning", "/termines", "/reglages", "/paysage", "/"];
const TOURS: Array<[number, number]> = [
  [1, 1500],
  [2, 1500],
  [3, 12_000],
  [4, 12_000],
];

function lireDepuis(offset: number): string {
  const fd = fs.openSync(JOURNAL, "r");
  const taille = fs.fstatSync(fd).size;
  const tampon = Buffer.alloc(taille - offset);
  fs.readSync(fd, tampon, 0, tampon.length, offset);
  fs.closeSync(fd);
  return tampon.toString("utf8");
}

function compter(texte: string) {
  const lignes = texte.split("\n").filter((l) => / atlas_app /.test(l));
  const allers = lignes.filter((l) => /duration: [\d.]+ ms\s+(execute|statement:)/.test(l));
  return {
    allers: allers.length,
    connexions: lignes.filter((l) => /connection authorized/.test(l)).length,
  };
}

async function main() {
  if (!fs.existsSync(JOURNAL)) throw new Error(`Journal de PostgreSQL introuvable : ${JOURNAL} (JOURNAL_PG).`);
  const navigateur = await lancerNavigateur();
  const page = await (await navigateur.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await page.goto(`${ADRESSE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${ADRESSE}/`, { timeout: 30_000 });
  await page.waitForLoadState("networkidle");

  console.log("tour  pause  écran      toucher→écran  serveur  allers  connexions");
  let totalAllers = 0;
  for (const [tour, pause] of TOURS) {
    for (const cible of CIBLES) {
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(pause);
      const offset = fs.statSync(JOURNAL).size;
      const attente = page.waitForResponse(
        (r) =>
          r.request().headers()["rsc"] === "1" &&
          !r.request().headers()["next-router-prefetch"] &&
          new URL(r.url()).pathname === cible,
        { timeout: 30_000 }
      );
      const t0 = Date.now();
      await page.locator(`nav a[href="${cible}"]`).first().click();
      const reponse = await attente;
      await reponse.finished();
      await page.waitForURL(`${ADRESSE}${cible}`, { timeout: 30_000 });
      const toucher = Date.now() - t0;
      await page.waitForTimeout(400);
      const c = compter(lireDepuis(offset));
      totalAllers += c.allers;
      console.log(
        `${String(tour).padEnd(6)}${String(pause / 1000).padEnd(7)}${cible.padEnd(11)}` +
          `${String(toucher).padStart(8)} ms${String(Math.round(reponse.request().timing().responseEnd)).padStart(8)} ms` +
          `${String(c.allers).padStart(8)}${String(c.connexions).padStart(12)}`
      );
    }
  }
  await navigateur.close();
  if (totalAllers === 0) {
    throw new Error("Aucun aller vers la base n'a été lu : la journalisation de PostgreSQL n'est pas posée, rien n'est mesuré.");
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
