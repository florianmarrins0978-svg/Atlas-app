// Le guetteur de la copie horaire (SCW-21) : chaque heure, regarder la copie
// la plus récente du compartiment `cause-sauvegardes`, et ouvrir une fiche
// GitHub si elle manque ou a vieilli. GitHub prévient le patron par e-mail.
//
// **Pourquoi un guetteur dehors, et pas une alerte envoyée par la copie.** Une
// copie qui échoue pourrait le dire ; une copie qui ne tourne plus (le
// déclencheur effacé, le conteneur arrêté, la clé expirée) ne dit rien. Le seul
// contrôle qui voit les deux regarde le résultat : la dernière copie arrivée.
//
// **Ce qu'il lit** : la liste du compartiment, que l'étape d'avant du workflow
// a écrite (`aws s3api list-objects-v2`, avec une clé en lecture seule). Une
// liste illisible ALERTE aussi : ne pas savoir n'est jamais « tout va bien ».
//
//   node scripts/guetter-sauvegarde.mjs <liste.json>
//
// Rend 1 quand il alerte, pour que le workflow rougisse aussi.

import { readFileSync } from "node:fs";
import path from "node:path";
import { fermerLaFiche, tenirLaFiche } from "./_fiche-github.mjs";

export const TITRE = "La copie horaire de la base ne se fait plus";

/** Au-delà, la copie est en retard : deux déclencheurs manqués, plus le retard des horaires de GitHub. */
export const RETARD_MAX_HEURES = 3;

/** En deçà, un fichier déposé n'est pas une copie : les contrôles de la copie refusent sous 1 000 octets avant compression. */
export const TAILLE_MIN_OCTETS = 200;

/**
 * Le verrou du compartiment garde chaque copie 30 jours, puis la règle de cycle
 * de vie l'efface (elle passe une fois par jour) : au-delà de 32 jours, cette
 * règle manque ou ne marche pas, et les copies s'empilent chaque heure.
 */
export const GARDE_MAX_JOURS = 32;

const GESTES = [
  "Ce qu'il faut regarder, dans l'ordre :",
  "",
  "1. Scaleway, Serverless, Containers, `cause-sauvegarde` : est-il prêt (pas en erreur) ? Son onglet Logs dit la dernière copie et pourquoi elle a échoué.",
  "2. Son onglet Triggers : le déclencheur `copie-horaire` existe-t-il encore ?",
  "3. Une clé expirée : IAM, Applications, `cause-sauvegarde-ecriture` (la copie) ou `cause-sauvegarde-lecture` (ce guetteur), onglet Clés API.",
  "4. Une copie de plus de 32 jours : Object Storage, `cause-sauvegardes`, Cycle de vie : la règle `expirer-copies-horaires` (dossier `horaire/`, 30 jours) existe-t-elle, et est-elle active ?",
  "",
  "Ou demande à Claude : sa clé de lecture voit l'état du conteneur et son déclencheur, pas ses journaux ni le compartiment. La fiche se ferme seule quand tout est rentré dans l'ordre.",
].join("\n");

/**
 * Le verdict, d'après la liste du compartiment. Fonction pure.
 * `liste` : la sortie JSON de `list-objects-v2` (champ `Contents`), ou
 * `{ illisible: true }` quand la lecture a échoué.
 */
export function verdictDesCopies(liste, maintenant) {
  if (!liste || liste.illisible) {
    return { alerte: true, corps: `Le guetteur n'a pas pu lire le compartiment des copies : clé de lecture expirée ou retirée, ou compartiment renommé. On ne sait donc pas si les copies se font.\n\n${GESTES}` };
  }
  const copies = (liste.Contents ?? []).filter((o) => /^horaire\/atlas-.+\.sql\.gz$/.test(o.Key ?? ""));
  if (copies.length === 0) {
    return { alerte: true, corps: `Aucune copie dans le compartiment : la copie horaire n'a jamais déposé de fichier.\n\n${GESTES}` };
  }
  const derniere = copies.reduce((a, b) => (Date.parse(a.LastModified) >= Date.parse(b.LastModified) ? a : b));
  const quand = Date.parse(derniere.LastModified);
  if (Number.isNaN(quand)) {
    return { alerte: true, corps: `La date de la dernière copie (${derniere.Key}) est illisible : « ${derniere.LastModified} ».\n\n${GESTES}` };
  }
  const heures = (maintenant.getTime() - quand) / 3_600_000;
  if (heures > RETARD_MAX_HEURES) {
    return { alerte: true, corps: `La dernière copie date de ${Math.floor(heures)} heures (${derniere.Key}). Elle devrait avoir moins d'une heure.\n\n${GESTES}` };
  }
  if ((derniere.Size ?? 0) < TAILLE_MIN_OCTETS) {
    return { alerte: true, corps: `La dernière copie (${derniere.Key}) ne fait que ${derniere.Size ?? 0} octets : ce n'est pas une base.\n\n${GESTES}` };
  }
  const plusVieille = copies.reduce((a, b) => (Date.parse(a.LastModified) <= Date.parse(b.LastModified) ? a : b));
  const jours = (maintenant.getTime() - Date.parse(plusVieille.LastModified)) / 86_400_000;
  if (jours > GARDE_MAX_JOURS) {
    return {
      alerte: true,
      corps: `La plus vieille copie a ${Math.floor(jours)} jours (${plusVieille.Key}) : les copies ne s'effacent plus au bout de 30 jours. Elles s'empilent, et la place payée grandit chaque heure.\n\n${GESTES}`,
    };
  }
  const octets = copies.reduce((total, c) => total + (c.Size ?? 0), 0);
  return { alerte: false, derniere: derniere.Key, heures, copies: copies.length, octets, jours };
}

function lireLaListe(fichier) {
  try {
    const texte = readFileSync(fichier, "utf8").trim();
    // Un compartiment vide rend une sortie vide, pas un JSON.
    return texte === "" ? { Contents: [] } : JSON.parse(texte);
  } catch (err) {
    console.error(`Liste illisible : ${err.message}`);
    return { illisible: true };
  }
}

async function principal() {
  const fichier = process.argv[2];
  if (!fichier) throw new Error("Le fichier de la liste est attendu : node scripts/guetter-sauvegarde.mjs <liste.json>");
  const v = verdictDesCopies(lireLaListe(fichier), new Date());
  if (!v.alerte) {
    console.log(
      `Dernière copie : ${v.derniere}, il y a ${Math.round(v.heures * 60)} minutes. ${v.copies} copies gardées, ${(v.octets / 1_000_000).toFixed(1)} Mo en tout, la plus vieille de ${Math.floor(v.jours)} jours.`
    );
    await fermerLaFiche(TITRE, `Les copies sont revenues à la normale : la dernière est ${v.derniere}.`);
    return;
  }
  console.log(v.corps);
  await tenirLaFiche(TITRE, v.corps);
  process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  principal().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
