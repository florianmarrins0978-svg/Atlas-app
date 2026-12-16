import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { getFournisseurTranscription } from "../src/server/ai/providers/transcription/fabrique";
import { getConfigIA } from "../src/server/ai/config";
import { construireIndiceDictee } from "../src/lib/vocabulaire-dictee";
import { PHRASES_DU_METIER, motEntendu } from "./_phrases-du-metier";

/**
 * **Les mots du métier, dits à voix haute et transcrits comme dans l'appli.**
 *
 *   npx tsx scripts/verifier-vocabulaire-dictee.mts              une voix
 *   npx tsx scripts/verifier-vocabulaire-dictee.mts --voix nova
 *
 * Sa demande du 16 décembre 2026 : *« teste d'autres mots et corrige les mots
 * qu'il comprend mal ; essaye d'en tester un maximum »*. Chaque phrase de
 * `_phrases-du-metier.ts` est lue par une voix de synthèse (OpenAI), puis passe
 * par LE fournisseur de transcription de l'appli, avec l'indice que l'appli
 * souffle (`construireIndiceDictee`, sans ses mots à lui, qui vivent dans sa
 * base). Ce qui sort est comparé, mot à mot, à ce qui a été dit.
 *
 * **Ce qu'il ne prouve pas** : une voix de synthèse n'est pas la sienne, ni un
 * chantier venteux. Un mot qu'elle fait mal entendre est un vrai défaut ; un
 * mot bien entendu ici peut encore l'être mal chez lui.
 *
 * **Il coûte** : une voix et une transcription par phrase, de l'ordre du
 * centime par phrase. Les voix sont gardées dans le dossier temporaire et ne
 * se repaient pas. Hors de la batterie, qui coupe les clés.
 */

const cles = new URL("../.devcontainer/charger-cles.sh", import.meta.url).pathname;
const envLocal = new URL("../.env.local", import.meta.url).pathname;
// Sur son espace, ses clés vivent dans `.env.local` ; ailleurs, le fichier
// n'existe pas et l'environnement suffit.
if (existsSync(cles) && existsSync(envLocal)) {
  for (const ligne of execFileSync("bash", [cles, envLocal], { encoding: "utf8" }).split("\n")) {
    const separateur = ligne.indexOf("=");
    if (separateur > 0) process.env[ligne.slice(0, separateur)] = ligne.slice(separateur + 1);
  }
}

const voix = process.argv.includes("--voix") ? process.argv[process.argv.indexOf("--voix") + 1] : "onyx";
const dossier = join(tmpdir(), "cause-vocabulaire-dictee");

async function direAVoixHaute(texte: string): Promise<Buffer> {
  mkdirSync(dossier, { recursive: true });
  const fichier = join(dossier, `${voix}-${createHash("sha1").update(texte).digest("hex").slice(0, 16)}.mp3`);
  if (existsSync(fichier)) return readFileSync(fichier);
  const reponse = await fetch(`${getConfigIA().openaiBaseUrl}/v1/audio/speech`, {
    method: "POST",
    headers: { Authorization: `Bearer ${getConfigIA().openaiApiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "gpt-4o-mini-tts",
      voice: voix,
      input: texte,
      response_format: "mp3",
      instructions: "Un artisan paysagiste français qui dicte son devis sur un chantier, débit naturel.",
    }),
  });
  if (!reponse.ok) throw new Error(`la voix de synthèse a répondu ${reponse.status} : ${await reponse.text()}`);
  const son = Buffer.from(await reponse.arrayBuffer());
  writeFileSync(fichier, son);
  return son;
}

async function main() {
  if (!getConfigIA().openaiApiKey) {
    console.error("❌ Aucune clé OpenAI : rien n'a été dit ni transcrit, et ce contrôle ne rend pas de vert sans mesure.");
    process.exit(1);
  }
  const transcripteur = getFournisseurTranscription();
  const indice = construireIndiceDictee();
  console.log(`Voix « ${voix} », transcription « ${transcripteur.nom} », ${PHRASES_DU_METIER.length} phrases.\n`);

  const malEntendus: { mot: string; ecrit: string }[] = [];
  const accents: { mot: string; ecrit: string }[] = [];
  let mots = 0;
  for (const [i, phrase] of PHRASES_DU_METIER.entries()) {
    const son = await direAVoixHaute(phrase.dit);
    const r = await transcripteur.transcrire(son, "audio/mpeg", indice);
    if (!r.succes) {
      console.error(`❌ ${i + 1}. la transcription a refusé : ${r.erreur.message}`);
      process.exit(1);
    }
    const manques: string[] = [];
    for (const mot of phrase.mots) {
      mots++;
      const verdict = motEntendu(r.texte, mot);
      if (verdict === "non") malEntendus.push({ mot, ecrit: r.texte.trim() });
      if (verdict === "accent") accents.push({ mot, ecrit: r.texte.trim() });
      if (verdict !== "oui") manques.push(`${mot}${verdict === "accent" ? " (accent)" : ""}`);
    }
    console.log(`${manques.length ? "❌" : "✅"} ${i + 1}. « ${r.texte.trim()} »${manques.length ? `\n      manque : ${manques.join(", ")}` : ""}`);
  }

  const justes = mots - malEntendus.length - accents.length;
  console.log(`\n${justes} mots sur ${mots} écrits juste ; ${malEntendus.length} mal entendus, ${accents.length} sans leur accent.`);
  if (malEntendus.length + accents.length > 0) process.exitCode = 1;
}
main();
