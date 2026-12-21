import { execFileSync } from "node:child_process";

const SON_FICHIER = new URL("../.env.local", import.meta.url).pathname;
const CHARGER = new URL("../.devcontainer/charger-cles.sh", import.meta.url).pathname;

/**
 * Pose dans `process.env` les clés d'IA de SON espace (`.env.local`), pour les
 * outils de mesure qui appellent les vrais fournisseurs (`verifier-ia.ts`,
 * `verifier-*-dictee*.mts`, `verifier-croquis-arrosage.mts`).
 *
 * **Par `charger-cles.sh`, jamais `process.loadEnvFile`**, pour la raison de
 * `demarrer.sh` : le modèle de `.env.local` porte des lignes VIDES, qui
 * écraseraient des clés déjà posées dans l'environnement. Le tri vit dans le
 * script, éprouvé par `test-charger-cles.ts`.
 *
 * **Hors de son espace, le fichier manque, et le script le dit en ne rendant
 * rien** (`[ -f "$FICHIER" ] || exit 0`). Il n'y a donc rien à rattraper ici.
 * Cinq copies de ce chargement vivaient dans cinq outils, quatre sous un
 * `catch` qui avalait toute panne du script : un outil de diagnostic aurait
 * répondu « aucune clé » à qui en avait, sans un mot (21 décembre 2026).
 */
export function chargerLesClesDeLEspace(fichier: string = SON_FICHIER): void {
  for (const ligne of execFileSync("bash", [CHARGER, fichier], { encoding: "utf8" }).split("\n")) {
    const separateur = ligne.indexOf("=");
    if (separateur > 0) process.env[ligne.slice(0, separateur)] = ligne.slice(separateur + 1);
  }
}
