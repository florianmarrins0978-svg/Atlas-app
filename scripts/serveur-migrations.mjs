// Le migrateur de Cause sur Scaleway : un petit serveur qui ne sait faire
// qu'une chose, jouer `npm run db:migrate` (`scripts/run-migrations.ts`) sous
// le rôle `atlas_owner`, quand le déploiement le lui demande.
//
// **Pourquoi un serveur, et pas une tâche planifiée Scaleway (« Job »).**
// Le 4 décembre 2026, la documentation de Scaleway le dit : les Jobs ne
// rejoignent pas encore un réseau privé. Une tâche ne joindrait donc la base
// qu'en l'ouvrant sur Internet. Un conteneur, lui, se branche au réseau privé
// de la base ; celle-ci n'a alors AUCUNE adresse publique. Ce conteneur est
// « privé » chez Scaleway : un appel sans jeton est refusé avant de l'atteindre.
// Le jour où les Jobs rejoindront un réseau privé, ce fichier pourra
// disparaître au profit d'une tâche.
//
// **Ce qu'il ne fait JAMAIS** : prendre une consigne dans la requête. Rien de
// ce qu'on lui envoie n'est lu ; il joue les migrations portées par son image,
// celles du commit qui va être servi. Le pire qu'un appel puisse provoquer est
// de rejouer un runner qui saute ce qui est déjà appliqué.
//
// **Et il ne renvoie pas le journal.** Les journaux d'un workflow GitHub d'un
// dépôt public se lisent par n'importe qui, et une erreur PostgreSQL peut
// citer une donnée d'un client (« Key (email)=(…) already exists »). La
// réponse dit seulement si c'est passé, combien de migrations, et le NOM du
// fichier qui a échoué. Le détail reste dans les journaux de Scaleway, que
// seul le compte du patron lit.

import http from "node:http";
import { spawn } from "node:child_process";
import path from "node:path";
import pg from "pg";
import { amorcerAvant, amorcerApres } from "./_amorcer-base.mjs";

const RACINE = path.join(import.meta.dirname, "..");
const PORT = Number(process.env.PORT ?? 8080);

// Juste après le démarrage d'une instance, le réseau privé peut refuser
// quelques secondes : la doc de Scaleway le dit (« transient connection
// errors ») et recommande de réessayer. On attend donc que la base réponde
// avant de jouer quoi que ce soit, plutôt que de faire échouer un déploiement
// sur un hoquet du réseau.
const ESSAIS_CONNEXION = Number(process.env.MIGRATEUR_ESSAIS ?? 10);
const PAUSE_MS = Number(process.env.MIGRATEUR_PAUSE_MS ?? 3000);

let enCours = false;

async function attendreLaBase(url) {
  let derniere = null;
  for (let essai = 1; essai <= ESSAIS_CONNEXION; essai++) {
    const client = new pg.Client({ connectionString: url, connectionTimeoutMillis: 5000 });
    try {
      await client.connect();
      await client.query("SELECT 1");
      await client.end();
      return { ok: true, essais: essai };
    } catch (err) {
      derniere = err;
      await client.end().catch((e) => console.error(`Fermeture du client : ${e?.message}`));
      console.error(`Base injoignable (essai ${essai}/${ESSAIS_CONNEXION}) : ${err?.code ?? err?.message}`);
      if (essai < ESSAIS_CONNEXION) await new Promise((r) => setTimeout(r, PAUSE_MS));
    }
  }
  return { ok: false, code: derniere?.code ?? "inconnu" };
}

async function avecUnClient(url, geste) {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    return await geste(client);
  } finally {
    await client.end();
  }
}

/** Joue le runner, journal vers la sortie du conteneur, et relève ce qu'il faut répondre. */
function jouerLesMigrations(url) {
  return new Promise((resolve) => {
    const enfant = spawn(process.execPath, [path.join(RACINE, "node_modules", "tsx", "dist", "cli.mjs"), path.join(RACINE, "scripts", "run-migrations.ts")], {
      cwd: RACINE,
      env: { ...process.env, DATABASE_URL: url },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let sortie = "";
    const garder = (morceau) => {
      const texte = morceau.toString();
      sortie += texte;
      process.stdout.write(texte);
    };
    enfant.stdout.on("data", garder);
    enfant.stderr.on("data", garder);
    enfant.on("close", (code) => resolve({ code, sortie }));
  });
}

/** Ce qui sort du journal pour la réponse : des noms de fichiers et des comptes, rien d'autre. */
export function resumerLeJournal(code, sortie) {
  const appliquees = /(\d+) migration\(s\) appliquée\(s\) \((\d+) déjà à jour\)/.exec(sortie);
  const echec = /Échec de la migration (\S+\.sql)/.exec(sortie);
  return {
    ok: code === 0,
    appliquees: appliquees ? Number(appliquees[1]) : null,
    dejaAJour: appliquees ? Number(appliquees[2]) : null,
    migrationEnEchec: echec ? echec[1] : null,
  };
}

function repondre(res, statut, corps) {
  res.writeHead(statut, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(corps));
}

const serveur = http.createServer(async (req, res) => {
  if (req.method === "GET" && (req.url === "/" || req.url === "/sante")) {
    return repondre(res, 200, { statut: "vivant" });
  }
  if (req.method !== "POST" || req.url !== "/migrer") {
    return repondre(res, 404, { erreur: "inconnu" });
  }
  // Deux déploiements qui se croiseraient ne jouent pas le runner en même
  // temps : le second l'apprend et échoue, il ne bascule rien.
  if (enCours) return repondre(res, 409, { ok: false, erreur: "migrations déjà en cours" });

  const url = process.env.DATABASE_URL;
  if (!url) return repondre(res, 500, { ok: false, erreur: "DATABASE_URL absent du migrateur" });

  enCours = true;
  try {
    // Une erreur de l'amorçage (un droit que la console n'a pas donné) se
    // journalise ici, et la réponse ne dit que le code SQL : jamais le texte,
    // qui part dans un journal public.
    const base = await attendreLaBase(url);
    if (!base.ok) return repondre(res, 503, { ok: false, erreur: `base injoignable après ${ESSAIS_CONNEXION} essais (${base.code})` });
    // L'amorçage (`_amorcer-base.mjs`) encadre le runner : avant, il refuse un
    // `atlas_app` qui traverse la RLS et pose les droits par défaut ; après,
    // la lecture de la sauvegarde sur chaque table, y compris celle du jour.
    const avant = await avecUnClient(url, amorcerAvant);
    if (!avant.ok) return repondre(res, 500, { ok: false, erreur: `amorçage refusé : ${avant.raison}` });
    const { code, sortie } = await jouerLesMigrations(url);
    const resume = resumerLeJournal(code, sortie);
    if (!resume.ok) return repondre(res, 500, resume);
    const apres = await avecUnClient(url, (c) => amorcerApres(c, avant));
    return repondre(res, 200, { ...resume, amorcage: { politiquesDeSauvegarde: apres.politiquesPosees, sauvegarde: apres.sauvegarde } });
  } catch (err) {
    console.error("Migrateur :", err);
    return repondre(res, 500, { ok: false, erreur: `erreur SQL ${err?.code ?? "inconnue"} pendant l'amorçage, voir les journaux du migrateur` });
  } finally {
    enCours = false;
  }
});

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  serveur.listen(PORT, "0.0.0.0", () => console.log(`Migrateur à l'écoute sur ${PORT}`));
  // Un arrêt de Scaleway pendant une migration : on laisse le runner finir sa
  // transaction plutôt que de couper net (le runner annule de lui-même ce qui
  // n'est pas allé au bout).
  process.on("SIGTERM", () => serveur.close(() => process.exit(0)));
}
