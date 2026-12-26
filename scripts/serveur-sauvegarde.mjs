// La copie horaire de la base de production (SCW-16) : un petit serveur qui ne
// sait faire qu'une chose, copier la base sous `atlas_sauvegarde` et déposer
// la copie compressée dans le compartiment `cause-sauvegardes`, quand le
// déclencheur horaire de Scaleway l'appelle.
//
// **Pourquoi un serveur, et pas une tâche planifiée (« Job »).** Pour la même
// raison que le migrateur (`serveur-migrations.mjs`) : la base n'a pas
// d'adresse publique, et seul un conteneur rejoint son réseau privé. Ce
// conteneur est « privé » chez Scaleway : un appel sans jeton est refusé avant
// de l'atteindre ; le déclencheur horaire, lui, passe.
//
// **Pourquoi toutes les heures alors que Scaleway fait déjà un instantané par
// jour.** L'instantané de Scaleway ne se télécharge pas et vit dans le même
// compte que la base ; sans cette copie, on perd jusqu'à 24 heures de saisie
// (`docs/lot-sauvegarde-cloture.md`, RPO). Elle tourne dans son propre
// conteneur et ne fait que LIRE la base, une fois par heure ; le temps de cette
// lecture se mesure à chaque copie (`duree_ms`), pour que « rien ne ralentit »
// reste un chiffre et pas une promesse.
//
// **Ce qu'il ne fait JAMAIS** : prendre une consigne dans la requête. Rien de
// ce qu'on lui envoie n'est lu. Le pire qu'un appel puisse provoquer est une
// copie de plus, et deux appels qui se croisent n'en font qu'une.
//
// **Ce qu'il ne garde pas** : une copie que les contrôles refusent (vide,
// sans données, amputée par la RLS, voir `_copier-base.sh`) n'est pas déposée.
// La durée de garde ne se décide pas ici : le verrou du compartiment
// (Conformité, 30 jours) et sa règle de cycle de vie la tiennent, et rien de
// ce que ce serveur porte ne peut effacer une copie (sa clé n'a pas ce droit).
//
// **Ce qu'il répond** : si c'est passé, la clé du fichier, sa taille, le
// nombre de lignes, ou l'étape qui a échoué. Jamais le journal : une erreur
// PostgreSQL peut citer une donnée d'un client. Le détail reste dans les
// journaux du conteneur, que seul le compte du patron lit. S'il échoue, aucune
// copie n'arrive, et le guetteur (`guetter-sauvegarde.mjs`) ouvre une fiche.

import http from "node:http";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createReadStream, createWriteStream } from "node:fs";
import { createGzip } from "node:zlib";
import { pipeline } from "node:stream/promises";
import os from "node:os";
import path from "node:path";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { attendreLaBase } from "./_attendre-base.mjs";

const RACINE = path.join(import.meta.dirname, "..");
const PORT = Number(process.env.PORT ?? 8080);
const ESSAIS_CONNEXION = Number(process.env.SAUVEGARDE_ESSAIS ?? 10);
const PAUSE_MS = Number(process.env.SAUVEGARDE_PAUSE_MS ?? 3000);

/** Les réglages du conteneur, sans valeur par défaut : un oubli arrête tout. */
export const REGLAGES = ["DATABASE_URL", "SAUVEGARDE_S3_ENDPOINT", "SAUVEGARDE_S3_REGION", "SAUVEGARDE_S3_BUCKET", "SAUVEGARDE_S3_ACCESS_KEY_ID", "SAUVEGARDE_S3_SECRET_ACCESS_KEY"];

/** Les noms des réglages absents (jamais leur valeur). Fonction pure. */
export function reglagesManquants(env) {
  return REGLAGES.filter((nom) => !env[nom]);
}

/**
 * La clé du fichier dans le compartiment. Fonction pure.
 *
 * En heure UTC, marquée « Z » : à l'heure de Paris, la nuit du passage à
 * l'heure d'hiver donnerait deux fois le même nom. Les secondes séparent deux
 * copies de la même minute (un appel à la main juste après le déclencheur).
 */
export function cleDeLaCopie(date) {
  const deux = (n) => String(n).padStart(2, "0");
  const jour = `${date.getUTCFullYear()}-${deux(date.getUTCMonth() + 1)}-${deux(date.getUTCDate())}`;
  const heure = `${deux(date.getUTCHours())}${deux(date.getUTCMinutes())}${deux(date.getUTCSeconds())}`;
  return `horaire/atlas-${jour}-${heure}Z.sql.gz`;
}

/**
 * Ce qui sort du journal de `_copier-base.sh` pour la réponse : des comptes et
 * le nom de l'étape, rien d'autre. Fonction pure.
 */
export function resumerLaCopie(code, sortie) {
  const faite = /✓ Copie faite : (\d+) ligne\(s\) de données, (\d+) octets\./.exec(sortie);
  if (code === 0 && faite) return { ok: true, lignes: Number(faite[1]), octetsSql: Number(faite[2]) };
  const etapes = [
    [/n'a pas ouvert de session/, "session"],
    [/La copie a échoué/, "pg_dump"],
    [/ce n'est pas une base/, "fichier vide"],
    [/AUCUNE ligne de données/, "aucune donnée"],
    [/NE VOIT PAS TOUTE LA BASE/, "rôle aveugle"],
    [/Aucun bloc de données lu/, "lecture du fichier"],
    [/Le compte de la table/, "compte en base"],
    // Après le compte : un compte qui échoue écrit les deux phrases.
    [/n'a pas répondu à la question/, "question à la base"],
    [/INCOMPLÈTE/, "copie incomplète"],
  ];
  const etape = etapes.find(([motif]) => motif.test(sortie))?.[1] ?? (code === 0 ? "résumé illisible" : "inconnue");
  return { ok: false, etape };
}

/** Joue `_copier-base.sh`, journal vers la sortie du conteneur. */
function copier(fichier, url) {
  return new Promise((resolve) => {
    const enfant = spawn("bash", [path.join(RACINE, "scripts", "_copier-base.sh"), fichier, url], {
      cwd: RACINE,
      // Toujours le chemin sans superutilisateur : c'est le seul qui existe
      // chez Scaleway, et c'est lui qui exige la confrontation des comptes.
      env: { ...process.env, ATLAS_SAUVEGARDE_RLS: "1" },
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
    enfant.on("error", (err) => resolve({ code: 127, sortie: `${sortie}\nlancement impossible : ${err.message}` }));
    enfant.on("close", (code) => resolve({ code, sortie }));
  });
}

function clientS3(env) {
  return new S3Client({
    region: env.SAUVEGARDE_S3_REGION,
    endpoint: env.SAUVEGARDE_S3_ENDPOINT,
    // Le style d'adresse des fournisseurs compatibles S3 (Scaleway, le faux
    // compartiment des contrôles), comme `src/server/storage/s3-storage.ts`.
    // Ce client-là n'est pas repris : il est en TypeScript, que cette image ne
    // fait pas tourner, et il lit les variables d'un autre compartiment, avec
    // une clé qui efface. Celle-ci ne fait qu'écrire.
    forcePathStyle: true,
    credentials: { accessKeyId: env.SAUVEGARDE_S3_ACCESS_KEY_ID, secretAccessKey: env.SAUVEGARDE_S3_SECRET_ACCESS_KEY },
  });
}

let enCours = false;

function repondre(res, statut, corps) {
  res.writeHead(statut, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(corps));
}

/** Une copie, de bout en bout. Rend le corps de la réponse et son statut. */
export async function sauvegarder(env = process.env, maintenant = new Date()) {
  const manquants = reglagesManquants(env);
  if (manquants.length > 0) return { statut: 500, corps: { ok: false, etape: "réglages", manquants } };

  const base = await attendreLaBase(env.DATABASE_URL, { essais: ESSAIS_CONNEXION, pauseMs: PAUSE_MS });
  if (!base.ok) return { statut: 503, corps: { ok: false, etape: "base injoignable", code: base.code } };

  const dossier = await mkdtemp(path.join(os.tmpdir(), "atlas-copie-"));
  const sql = path.join(dossier, "copie.sql");
  const gz = `${sql}.gz`;
  try {
    // La durée de lecture de la base : ce que l'appli partage avec la copie.
    // Elle se lit dans chaque réponse et dans le journal du conteneur.
    const debut = Date.now();
    const { code, sortie } = await copier(sql, env.DATABASE_URL);
    const dureeMs = Date.now() - debut;
    const resume = resumerLaCopie(code, sortie);
    if (!resume.ok) return { statut: 500, corps: { ...resume, duree_ms: dureeMs } };

    await pipeline(createReadStream(sql), createGzip({ level: 9 }), createWriteStream(gz));
    const octets = await readFile(gz);
    const cle = cleDeLaCopie(maintenant);
    try {
      await clientS3(env).send(new PutObjectCommand({ Bucket: env.SAUVEGARDE_S3_BUCKET, Key: cle, Body: octets, ContentType: "application/gzip" }));
    } catch (err) {
      // Le nom et le code HTTP de l'erreur disent pourquoi (clé expirée, droit
      // manquant, compartiment mal nommé) sans rien porter de la base.
      console.error("Dépôt refusé :", err);
      return { statut: 502, corps: { ok: false, etape: "dépôt", erreur: err?.name ?? "inconnue", http: err?.$metadata?.httpStatusCode ?? null } };
    }
    console.log(`Copie déposée : ${cle}, ${octets.length} octets compressés, ${resume.lignes} lignes, base lue en ${dureeMs} ms.`);
    return { statut: 200, corps: { ok: true, cle, octets: octets.length, lignes: resume.lignes, duree_ms: dureeMs } };
  } finally {
    await rm(dossier, { recursive: true, force: true });
  }
}

const serveur = http.createServer(async (req, res) => {
  if (req.method === "GET" && (req.url === "/" || req.url === "/sante")) {
    return repondre(res, 200, { statut: "vivant" });
  }
  if (req.method !== "POST" || req.url !== "/sauvegarder") {
    return repondre(res, 404, { erreur: "inconnu" });
  }
  if (enCours) return repondre(res, 409, { ok: false, etape: "copie déjà en cours" });
  enCours = true;
  try {
    const { statut, corps } = await sauvegarder();
    return repondre(res, statut, corps);
  } catch (err) {
    console.error("Copie horaire :", err);
    return repondre(res, 500, { ok: false, etape: "imprévue", code: err?.code ?? null });
  } finally {
    enCours = false;
  }
});

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  serveur.listen(PORT, "0.0.0.0", () => console.log(`Copie horaire à l'écoute sur ${PORT}`));
  // Un arrêt de Scaleway pendant une copie : on la laisse finir plutôt que de
  // couper net ; une copie interrompue n'est jamais déposée.
  process.on("SIGTERM", () => serveur.close(() => process.exit(0)));
}
