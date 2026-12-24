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
      npx tsx scripts/mesurer-changement-d-ecran.mts scripts/parcours-lenteur-24-decembre.json

  **Un parcours, en second argument (24 décembre 2026).** Sa plainte du jour
  nommait des écrans hors des onglets (la fiche d'un client, Ma TVA, Mon
  comptable, les Réglages) : un fichier JSON en décrit les étapes, chacune
  `{ nom, clic }` (un sélecteur à toucher), `{ nom, retour: true }` (la flèche)
  ou `{ nom, aller }` (une adresse ouverte sans mesure). Sans fichier, les
  onglets du bas, comme le 7 décembre. « Écran figé » : du toucher au
  changement d'écran, écran d'attente compris.

  Sans lignes dans le journal, il refuse de conclure : un compte de zéro aller
  n'est pas une base rapide, c'est une mesure impossible (`CLAUDE.md` §5).
*/
import fs from "node:fs";
import { lancerNavigateur } from "./e2e-browser";
import { ADRESSE } from "./_adresse";

const JOURNAL = process.env.JOURNAL_PG ?? "/tmp/atlas-pgdata/log";

type Etape = { nom: string; clic?: string; retour?: true; aller?: string };

/** Les onglets du bas, le parcours du 7 décembre 2026. */
const ONGLETS: Etape[] = ["/planning", "/termines", "/reglages", "/paysage", "/"].map((c) => ({ nom: c, clic: `nav a[href="${c}"]` }));

/** Deux pauses courtes, puis deux de douze secondes : au-delà, le pool a refermé ses connexions. */
const PAUSES = [1500, 1500, 12_000, 12_000];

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
  const etapes: Etape[] = process.argv[2] ? JSON.parse(fs.readFileSync(process.argv[2], "utf8")) : ONGLETS;
  const navigateur = await lancerNavigateur();
  const page = await (await navigateur.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await page.goto(`${ADRESSE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${ADRESSE}/`, { timeout: 30_000 });
  await page.waitForLoadState("networkidle");

  console.log("tour  pause  étape                          écran figé  serveur  allers  connexions  préchargements");
  let totalAllers = 0;
  // `TOURS=2` : les deux premiers seulement, pour un long parcours.
  for (const [n, pause] of PAUSES.slice(0, Number(process.env.TOURS ?? PAUSES.length)).entries()) {
    const tour = n + 1;
    for (const e of etapes) {
      if (e.aller) {
        await page.goto(`${ADRESSE}${e.aller}`, { waitUntil: "networkidle" });
        continue;
      }
      const cible = e.retour ? page.locator("[data-geste-retour]") : page.locator(e.clic!);
      if ((await cible.count()) === 0) {
        console.log(`${String(tour).padEnd(6)}${String(pause / 1000).padEnd(7)}${e.nom.padEnd(31)}absent de l'écran`);
        continue;
      }
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(pause);
      const offset = fs.statSync(JOURNAL).size;
      // La réponse de l'écran, pas ses préchargements : un retour n'en demande aucune.
      const reponses: Array<{ fin: number }> = [];
      // Chaque préchargement réveille le serveur et relit la session : il se compte.
      let prechargements = 0;
      const surReponse = (r: import("playwright").Response) => {
        const h = r.request().headers();
        if (h["rsc"] !== "1") return;
        if (h["next-router-prefetch"]) prechargements++;
        else reponses.push({ fin: r.request().timing().responseEnd });
      };
      page.on("requestfinished", (q) => void q.response().then((r) => r && surReponse(r)));
      const avant = page.url();
      const t0 = Date.now();
      await cible.first().click();
      // L'adresse elle-même, et non `waitForURL` : dans les suites, celui-ci attend
      // aussi le départ de l'écran d'attente (`scripts/e2e-browser.ts`), et c'est
      // justement le toucher qu'on mesure ici.
      await page.waitForFunction((a) => location.href !== a, avant, { polling: "raf", timeout: 30_000 });
      const fige = Date.now() - t0;
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(400);
      page.removeAllListeners("requestfinished");
      const c = compter(lireDepuis(offset));
      totalAllers += c.allers;
      const serveur = Math.round(Math.max(0, ...reponses.map((r) => r.fin)));
      console.log(
        `${String(tour).padEnd(6)}${String(pause / 1000).padEnd(7)}${e.nom.padEnd(31)}` +
          `${String(fige).padStart(7)} ms${String(serveur).padStart(6)} ms${String(c.allers).padStart(8)}${String(c.connexions).padStart(12)}${String(prechargements).padStart(16)}`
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
