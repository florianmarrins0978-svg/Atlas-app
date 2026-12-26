// Rappel de la clé de déploiement Scaleway, avant qu'elle n'expire.
//
// L'organisation Scaleway borne la vie d'une clé à un an (5 décembre 2026).
// Deux clés partagent la même date, exprès : celle du déploiement (GitHub) et
// celle des fichiers (`cause-fichiers`, dans le conteneur `cause`). La seconde
// est la plus grave : expirée, l'appli ne lit plus les photos ni les PDF.
// La clé Brevo du conteneur (`cause-production`) expire le 5 décembre 2027,
// un jour après : le même rappel la couvre. Les deux clés de la copie horaire
// (`cause-sauvegarde-ecriture`, `cause-sauvegarde-lecture`, 26 décembre 2026)
// se créent avec la date de celle du déploiement, pour la même raison.
// Une clé expirée ne fait pas tomber l'appli servie, mais plus aucune mise à
// jour ne part, et personne ne retient une date pendant un an. Le patron a
// choisi le rappel plutôt qu'une clé sans fin : une clé qui fuit meurt alors
// d'elle-même.
//
// La date vit dans la variable GitHub `SCW_CLE_EXPIRE_LE` (AAAA-MM-JJ), qu'il
// repose à chaque clé neuve. Une date absente ou illisible ALERTE aussi : ne
// pas savoir n'est jamais « tout va bien ».

import { tenirLaFiche } from "./_fiche-github.mjs";

export const TITRE = "Refaire la clé de déploiement Scaleway";
export const PREAVIS_JOURS = 30;

const ETAPES = [
  "Ce qu'il faut faire, cinq minutes :",
  "",
  "1. Scaleway, IAM, Applications, cause-deploiement, onglet Clés API : générer une clé neuve, expiration dans un an.",
  "2. GitHub, Settings, Secrets and variables, Actions : remplacer le secret SCW_SECRET_KEY par la clé secrète neuve.",
  "3. Au même endroit, onglet Variables : mettre SCW_CLE_EXPIRE_LE à la nouvelle date (AAAA-MM-JJ).",
  "4. Scaleway : supprimer l'ancienne clé.",
  "5. Même geste pour l'application cause-fichiers (clé « Object Storage », projet préféré Cause-beta) : remplacer STORAGE_S3_ACCESS_KEY_ID et STORAGE_S3_SECRET_ACCESS_KEY dans les secrets du conteneur cause, redéployer, puis supprimer l'ancienne.",
  "6. Même geste pour les deux clés de la copie horaire de la base : cause-sauvegarde-ecriture (remplacer SAUVEGARDE_S3_ACCESS_KEY_ID et SAUVEGARDE_S3_SECRET_ACCESS_KEY dans les secrets du conteneur cause-sauvegarde, redéployer) et cause-sauvegarde-lecture (remplacer les secrets GitHub SAUVEGARDE_LECTURE_CLE_ACCES et SAUVEGARDE_LECTURE_CLE_SECRETE). Sans la première, plus aucune copie ne se fait.",
  "7. Brevo, SMTP et API, Clés API : générer une clé neuve « cause-production », accès restreint, seulement Emails transactionnels sur Tous ; remplacer BREVO_API_KEY dans les secrets du conteneur cause, redéployer, puis supprimer l'ancienne. Sans elle, plus aucun e-mail ne part, pas même les codes de connexion.",
  "",
  "Fermer cette fiche ensuite. Attention : si la clé de cause-fichiers expire, l'appli ne lit plus ni ne range les photos et les PDF de tes clients. Elle expire le même jour que celle du déploiement, exprès.",
].join("\n");

/** @returns {{ alerte: false } | { alerte: true, corps: string }} */
export function verdictCle(dateExpiration, aujourdHui) {
  const brute = (dateExpiration ?? "").trim();
  if (!brute) {
    return { alerte: true, corps: `La date d'expiration de la clé n'est pas posée : la variable SCW_CLE_EXPIRE_LE est vide.\n\n${ETAPES}` };
  }
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(brute);
  const fin = m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN;
  if (!m || Number.isNaN(fin) || new Date(fin).getUTCDate() !== +m[3]) {
    return { alerte: true, corps: `La variable SCW_CLE_EXPIRE_LE vaut « ${brute} », qui n'est pas une date AAAA-MM-JJ.\n\n${ETAPES}` };
  }
  const jour = Date.UTC(aujourdHui.getUTCFullYear(), aujourdHui.getUTCMonth(), aujourdHui.getUTCDate());
  const reste = Math.round((fin - jour) / 86_400_000);
  if (reste > PREAVIS_JOURS) return { alerte: false };
  const quand = reste < 0 ? `a expiré le ${brute}. Les mises à jour ne partent plus.` : reste === 0 ? `expire aujourd'hui (${brute}).` : `expire dans ${reste} jour${reste > 1 ? "s" : ""}, le ${brute}.`;
  return { alerte: true, corps: `La clé de déploiement Scaleway ${quand}\n\n${ETAPES}` };
}

async function principal() {
  const v = verdictCle(process.env.SCW_CLE_EXPIRE_LE, new Date());
  if (!v.alerte) {
    console.log(`Clé valable encore plus de ${PREAVIS_JOURS} jours (${process.env.SCW_CLE_EXPIRE_LE}). Rien à faire.`);
    return;
  }
  console.log(v.corps);
  // Une seule fiche ouverte à la fois : on la met à jour plutôt que d'en empiler une par jour.
  await tenirLaFiche(TITRE, v.corps);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  principal().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
