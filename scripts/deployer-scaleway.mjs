// Les gestes du déploiement de Cause sur Scaleway, appelés par
// `.github/workflows/deployer-scaleway.yml` (et à la main pour un retour
// arrière). Aucune dépendance : l'API de Scaleway, `fetch`, et rien d'autre.
//
//   node scripts/deployer-scaleway.mjs image-actuelle --conteneur <id>
//   node scripts/deployer-scaleway.mjs basculer --conteneur <id> --image <réf>
//   node scripts/deployer-scaleway.mjs migrer   --conteneur <id> --image <réf>
//   node scripts/deployer-scaleway.mjs verifier --url <https://…> --commit <court>
//
// Lit SCW_SECRET_KEY (la clé de l'application IAM du déploiement), et
// SCW_REGION, sans valeur par défaut : le 5 décembre 2026 la pile est partie à
// Amsterdam (nl-ams), Paris étant fermé aux bases gérées. Une région oubliée
// arrête tout au lieu de viser des conteneurs parisiens qui n'existent pas.
// SCW_API ne sert qu'aux contrôles, pour parler à une fausse API.
//
// **L'API est la v1 de Serverless Containers, jamais v1beta1.** Le 5 décembre
// 2026, le premier déploiement s'est arrêté sur « 404 Container was not
// found » : la v1beta1 ne voyait pas le migrateur, pourtant prêt dans la
// console. Chemins et champs relevés dans le SDK officiel
// (`@scaleway/sdk-container` 2.24.0, `dist/v1`) : `image` remplace
// `registry_image`, `public_endpoint` remplace `domain_name`, `ready_at`
// n'existe plus, et changer l'image déploie aussitôt.
//
// **Rien de secret n'est écrit.** Les journaux d'un workflow d'un dépôt public
// se lisent par n'importe qui : on écrit des états, des noms d'images, des
// codes HTTP ; jamais une clé, jamais le corps d'une erreur de la base.

import path from "node:path";

const API = process.env.SCW_API ?? "https://api.scaleway.com";

// Un déploiement Scaleway prend une à trois minutes ; dix, c'est qu'il ne
// viendra pas. Les durées se règlent par l'environnement pour les contrôles.
const ATTENTE_DEPLOIEMENT_MS = Number(process.env.ATTENTE_DEPLOIEMENT_MS ?? 10 * 60 * 1000);
const ATTENTE_VERIFICATION_MS = Number(process.env.ATTENTE_VERIFICATION_MS ?? 5 * 60 * 1000);
const PAS_MS = Number(process.env.PAS_MS ?? 10 * 1000);
// Si aucun déploiement n'est visible ce délai après le changement d'image, on
// le demande explicitement (voir `basculer`).
const RELANCE_MS = Number(process.env.RELANCE_MS ?? 60 * 1000);

class Refus extends Error {}

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

function cle() {
  const k = process.env.SCW_SECRET_KEY;
  if (!k) throw new Refus("SCW_SECRET_KEY absent : le secret GitHub n'est pas posé.");
  return k;
}

function region() {
  const r = process.env.SCW_REGION;
  if (!r) throw new Refus("SCW_REGION absent : la variable GitHub n'est pas posée (nl-ams ou fr-par).");
  return r;
}

async function api(methode, chemin, corps) {
  const reponse = await fetch(`${API}/containers/v1/regions/${region()}${chemin}`, {
    method: methode,
    headers: { "X-Auth-Token": cle(), "content-type": "application/json" },
    body: corps ? JSON.stringify(corps) : undefined,
  });
  if (!reponse.ok) {
    // Le message de l'API de Scaleway dit pourquoi (droits, identifiant) et
    // ne porte aucun secret : il se montre.
    const texte = await reponse.text();
    throw new Refus(`API Scaleway ${methode} ${chemin} : ${reponse.status} ${texte.slice(0, 300)}`);
  }
  return reponse.json();
}

const lireConteneur = (id) => api("GET", `/containers/${id}`);

/**
 * Où en est un déploiement, d'après ce que l'API rend.
 *
 * Fonction pure : c'est elle qui décide, et elle s'éprouve sans réseau.
 * « Prêt » ne suffit pas : un conteneur encore prêt sur l'ancien déploiement
 * dit déjà la nouvelle image. La v1 n'a plus de `ready_at` pour les
 * départager : il faut avoir VU le déploiement passer (un statut autre que
 * `ready` depuis la demande), puis le voir prêt.
 */
export function etatDuDeploiement(conteneur, imageVoulue, deploiementVu) {
  const statut = conteneur.status;
  if (statut === "error") return { fini: true, ok: false, raison: conteneur.error_message ?? "statut error, sans message" };
  if (conteneur.image !== imageVoulue) return { fini: true, ok: false, raison: `l'image enregistrée est ${conteneur.image}, pas ${imageVoulue}` };
  if (statut === "ready" && deploiementVu) return { fini: true, ok: true };
  return { fini: false, statut, pretSansDeploiementVu: statut === "ready" && !deploiementVu };
}

/** Fait servir `image` par le conteneur, et attend qu'il la serve. Rend l'image d'avant. */
async function basculer(id, image) {
  const avant = await lireConteneur(id);
  // Les images portent le commit : la même étiquette, c'est le même contenu.
  // La redéployer ne changerait rien, et aucun déploiement ne se verrait.
  if (avant.image === image && avant.status === "ready") {
    console.log(`Image déjà servie : ${image}.`);
    return avant.image;
  }
  const demandeA = Date.now();
  const apres = await api("PATCH", `/containers/${id}`, { image });
  console.log(`Image demandée : ${image} (avant : ${avant.image ?? "aucune"})`);
  let deploiementVu = apres.status !== "ready";

  const fin = Date.now() + ATTENTE_DEPLOIEMENT_MS;
  let relance = false;
  while (Date.now() < fin) {
    await pause(PAS_MS);
    const conteneur = await lireConteneur(id);
    deploiementVu ||= conteneur.status !== "ready";
    const etat = etatDuDeploiement(conteneur, image, deploiementVu);
    if (etat.fini) {
      if (!etat.ok) throw new Refus(`Le déploiement a échoué : ${etat.raison}`);
      console.log("Conteneur prêt sur la nouvelle image.");
      return avant.image ?? null;
    }
    if (etat.pretSansDeploiementVu && !relance && Date.now() - demandeA > RELANCE_MS) {
      await api("POST", `/containers/${id}/redeploy`, {});
      relance = true;
      console.log("Déploiement demandé explicitement.");
    } else {
      console.log(`… ${etat.statut}`);
    }
  }
  throw new Refus(`Le conteneur n'est pas prêt après ${ATTENTE_DEPLOIEMENT_MS / 60000} minutes.`);
}

/** Met le migrateur sur l'image du commit, puis lui fait jouer les migrations. */
async function migrer(id, image) {
  await basculer(id, image);
  const conteneur = await lireConteneur(id);
  // `public_endpoint` est rendu avec son « https:// » dans la console ; le SDK
  // ne dit pas si l'API l'écrit aussi. On ne parie pas : il est ajouté s'il manque.
  const url = `${conteneur.public_endpoint.replace(/^(?!https?:\/\/)/, "https://").replace(/\/$/, "")}/migrer`;
  // Un migrateur à zéro instance met quelques secondes à se réveiller, et le
  // relais de Scaleway répond 502 à 504 pendant ce temps. Ces trois-là se
  // réessaient ; tout autre refus arrête le déploiement.
  for (let essai = 1; essai <= 5; essai++) {
    const reponse = await fetch(process.env.MIGRATEUR_URL ?? url, { method: "POST", headers: { "X-Auth-Token": cle() } });
    const corps = await reponse.json().catch(() => ({ illisible: true }));
    if (reponse.status === 200 && corps.ok === true) {
      console.log(`Migrations vertes : ${corps.appliquees} appliquée(s), ${corps.dejaAJour} déjà à jour.`);
      return;
    }
    if ([502, 503, 504].includes(reponse.status) && essai < 5) {
      console.log(`Migrateur pas encore prêt (${reponse.status}), nouvel essai.`);
      await pause(PAS_MS);
      continue;
    }
    throw new Refus(`Migrations en échec (${reponse.status}) : ${corps.migrationEnEchec ?? corps.erreur ?? "voir les journaux du migrateur dans la console Scaleway"}. La version servie ne change pas.`);
  }
}

/** La page publique dit-elle servir ce commit ? Fonction pure. */
export function versionAnnoncee(html) {
  const m = /Version exécutée<\/dt><dd>([^<]*)<\/dd>/.exec(html);
  return m ? m[1] : null;
}
export function sertLeCommit(html, commit) {
  const v = versionAnnoncee(html);
  return v !== null && v.split(", ").includes(commit);
}

/** L'adresse publique répond, la configuration et la base sont bonnes, et c'est bien ce commit. */
async function verifier(url, commit) {
  const fin = Date.now() + ATTENTE_VERIFICATION_MS;
  let dernier = "";
  while (Date.now() < fin) {
    try {
      const live = await fetch(`${url}/api/health/live`, { cache: "no-store" });
      // `live` répond 200 même quand la configuration est fausse (essai du
      // 4 décembre 2026) : `ready` lit la configuration et joint la base.
      const ready = await fetch(`${url}/api/health/ready`, { cache: "no-store" });
      const banc = await fetch(`${url}/api/health/banc`, { cache: "no-store" });
      const html = await banc.text();
      dernier = `live ${live.status}, ready ${ready.status}, version « ${versionAnnoncee(html) ?? "illisible"} »`;
      if (live.status === 200 && ready.status === 200 && sertLeCommit(html, commit)) {
        console.log(`Adresse publique vérifiée : ${dernier}.`);
        return;
      }
    } catch (err) {
      dernier = `injoignable (${err?.cause?.code ?? err?.message})`;
    }
    console.log(`… ${dernier}`);
    await pause(PAS_MS);
  }
  throw new Refus(`L'adresse publique ne sert pas ${commit} correctement : ${dernier}.`);
}

function option(nom) {
  const i = process.argv.indexOf(`--${nom}`);
  const valeur = i > 0 ? process.argv[i + 1] : undefined;
  if (!valeur) throw new Refus(`--${nom} manquant`);
  return valeur;
}

async function principal() {
  const geste = process.argv[2];
  if (geste === "image-actuelle") return console.log((await lireConteneur(option("conteneur"))).image ?? "");
  if (geste === "basculer") return void (await basculer(option("conteneur"), option("image")));
  if (geste === "migrer") return migrer(option("conteneur"), option("image"));
  if (geste === "verifier") return verifier(option("url").replace(/\/$/, ""), option("commit"));
  throw new Refus(`Geste inconnu : ${geste ?? "(aucun)"}`);
}

if (process.argv[1] && import.meta.filename === path.resolve(process.argv[1])) {
  principal().catch((err) => {
    console.error(err instanceof Refus ? `✗ ${err.message}` : err);
    process.exit(1);
  });
}
