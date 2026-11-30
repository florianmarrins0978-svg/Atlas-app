/**
 * MESURER le diagnostic végétal sur les photos des fiches, avant de le croire.
 *
 *   npx tsx scripts/mesurer-diagnostic.ts                    toutes les photos (demande --oui)
 *   npx tsx scripts/mesurer-diagnostic.ts --oui
 *   npx tsx scripts/mesurer-diagnostic.ts --fiches bombyx-disparate,oidium-rosier
 *   npx tsx scripts/mesurer-diagnostic.ts --limite 20
 *
 * (Pas de raccourci `npm run` : toucher `package.json` ferait passer cet outil
 * au niveau 3, celui de la batterie entière, pour un script qui n'est pas du
 * produit.)
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * **Sa demande du 30 novembre 2026 :** *« l'idée, c'est qu'elle ne se trompe
 * pas ; à partir d'une photo […] on n'a pas le droit à l'erreur »*.
 *
 * Chaque photo d'une fiche est une photo dont on CONNAÎT la réponse. On la
 * passe dans le vrai moteur (`analyser`, le même que l'écran), comme si c'était
 * la sienne, et l'on compte : juste, prudent, FAUX, panne (`_mesure-diagnostic.ts`).
 * Le seuil pour lui livrer le diagnostic : zéro réponse fausse affirmée.
 *
 * **Ce que la mesure ne dit PAS, et il faut le savoir pour la lire :** les
 * photos des fiches sont choisies de près, nettes, sur le bon organisme. Les
 * siennes seront prises sur un chantier. Un vert ici est une condition
 * nécessaire, jamais une preuve suffisante.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * **Où elle tourne.** Sur son espace, où les clés d'IA sont posées : chaque
 * photo est un appel payé au fournisseur, d'où le `--oui` au-delà de vingt.
 * Ici, sans clé, elle refuse de rendre quoi que ce soit (`CLAUDE.md` §1 ter).
 *
 * **Jamais sur sa base.** Les fiches sont importées dans la base d'ESSAI de
 * l'atelier (`atlas_test`, ou `atlas_test_aN`) ; un nom de base qui ne commence
 * pas par `atlas_test` fait refuser la mesure avant la première écriture.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { prendreUnAtelierSync } from "./_atelier";
import { basesDeLAtelier } from "./_bases-essai";
import { bilanDe, moisDeMesure, verdictDe, type IssueMesuree, type Verdict } from "./_mesure-diagnostic";

// Même chargement de clés que `verifier-dictee-devis.mts`. Hors de son espace,
// les deux fichiers manquent : on le constate au lieu d'avaler une erreur.
const chargeur = new URL("../.devcontainer/charger-cles.sh", import.meta.url).pathname;
const cles = new URL("../.env.local", import.meta.url).pathname;
if (existsSync(chargeur) && existsSync(cles)) {
  for (const ligne of spawnSync("bash", [chargeur, cles], { encoding: "utf8" }).stdout.split("\n")) {
    const separateur = ligne.indexOf("=");
    if (separateur > 0) process.env[ligne.slice(0, separateur)] = ligne.slice(separateur + 1);
  }
}

const args = process.argv.slice(2);
const valeur = (nom: string) => {
  const i = args.indexOf(nom);
  return i >= 0 ? args[i + 1] : undefined;
};
const DOSSIER = valeur("--dossier") ?? "donnees/phyto/brouillons/fiches";
const FILTRE = valeur("--fiches")?.split(",").map((c) => c.trim()).filter(Boolean) ?? null;
const LIMITE = valeur("--limite") ? Number(valeur("--limite")) : null;
const RAPPORT = "/tmp/atlas-mesure-diagnostic.json";

type PhotoAMesurer = { code: string; fichier: string; mois: number };

function photosDuDossier(): PhotoAMesurer[] {
  const photos: PhotoAMesurer[] = [];
  for (const nom of readdirSync(DOSSIER).filter((f) => f.endsWith(".json")).sort()) {
    const lot = JSON.parse(readFileSync(path.join(DOSSIER, nom), "utf8"));
    for (const fiche of lot.fiches) {
      if (FILTRE && !FILTRE.includes(fiche.code)) continue;
      for (const image of fiche.images ?? []) {
        photos.push({ code: fiche.code, fichier: image.fichier, mois: moisDeMesure(fiche.periodeDebutMois ?? null) });
      }
    }
  }
  return LIMITE !== null ? photos.slice(0, LIMITE) : photos;
}

function lancer(nom: string, commande: string, arguments_: string[], env: Record<string, string>): void {
  const r = spawnSync(commande, arguments_, { stdio: "inherit", env: { ...process.env, ...env } });
  if (r.status !== 0) {
    console.error(`\n❌ ${nom} a échoué : la mesure s'arrête avant d'avoir appelé le modèle.\n`);
    process.exit(1);
  }
}

async function main() {
  const photos = photosDuDossier();
  if (photos.length === 0) {
    console.error(`\n❌ Aucune photo à mesurer dans ${DOSSIER}${FILTRE ? ` pour ${FILTRE.join(", ")}` : ""}.\n`);
    process.exit(1);
  }
  if (photos.length > 20 && !args.includes("--oui")) {
    console.error(
      `\n${photos.length} photos à mesurer, soit ${photos.length} appels payés au fournisseur d'IA.\n` +
        "   Relancez avec --oui pour les faire, ou --limite 20 pour un premier essai.\n"
    );
    process.exit(1);
  }

  // La base d'essai de l'atelier, et elle seule.
  const atelier = prendreUnAtelierSync();
  const { APP, OWNER, SUPER } = basesDeLAtelier(atelier);
  const nomDeBase = decodeURIComponent(new URL(OWNER).pathname.replace(/^\//, ""));
  if (!nomDeBase.startsWith("atlas_test")) {
    console.error(`\n❌ La base visée est « ${nomDeBase} » : la mesure ne s'écrit que dans une base d'essai atlas_test.\n`);
    process.exit(1);
  }
  // Le moteur et sa configuration lisent l'adresse à l'import : elle se pose AVANT.
  process.env.DATABASE_URL = APP;

  // Sans modèle, rien à mesurer : on le dit AVANT de toucher à la moindre base.
  const { getConfigIA } = await import("../src/server/ai/config");
  if (getConfigIA().llmProvider === "dev") {
    console.error(
      "\n❌ AUCUN MODÈLE BRANCHÉ : cette mesure n'a RIEN vérifié.\n" +
        "   Le diagnostic regarde la photo avec un modèle d'IA ; sans clé, il n'y a rien à mesurer.\n" +
        "   Lancez-la depuis votre espace de travail, où vos clés sont posées.\n"
    );
    process.exit(1);
  }

  lancer("La préparation de la base d'essai", "npx", ["tsx", "scripts/preparer-atelier.ts"], {
    ATLAS_BASE_SUPER: SUPER,
    ATLAS_BASE_OWNER: OWNER,
    ATLAS_BASE_APP: APP,
  });
  lancer("L'import des fiches", "npx", ["tsx", "scripts/importer-fiches-phyto.ts", DOSSIER], { DATABASE_URL: OWNER });

  const { analyser } = await import("../src/server/diagnostic/moteur");
  const { db } = await import("../src/server/db/client");
  const { fichesPhyto } = await import("../src/server/db/schema");
  const codeDe = new Map((await db.select({ id: fichesPhyto.id, code: fichesPhyto.code }).from(fichesPhyto)).map((f) => [f.id, f.code]));

  console.log(`\n=== Diagnostic mesuré sur ${photos.length} photo(s), base ${nomDeBase} ===\n`);
  const lignes: { code: string; fichier: string; verdict: Verdict; rendu: string | null; pistes: string[]; dansLesPistes: boolean }[] = [];

  for (const [rang, photo] of photos.entries()) {
    const octets = readFileSync(photo.fichier);
    const mimeType = photo.fichier.endsWith(".png") ? "image/png" : "image/jpeg";
    const faite = await analyser([{ base64: octets.toString("base64"), mimeType }], {
      complementDejaDemande: false,
      maintenant: new Date(2026, photo.mois - 1, 15),
    });
    const issue: IssueMesuree =
      faite.issue.type === "rendu"
        ? { type: "rendu", ficheCode: codeDe.get(faite.issue.ficheId) ?? "?" }
        : { type: faite.issue.type };
    const pistes = faite.hypotheses.slice(0, 3).map((h) => codeDe.get(h.ficheId) ?? "?");
    const verdict = verdictDe(photo.code, issue);
    const rendu = issue.type === "rendu" ? issue.ficheCode : null;
    lignes.push({ code: photo.code, fichier: photo.fichier, verdict, rendu, pistes, dansLesPistes: pistes.includes(photo.code) });
    const marque = { juste: "✓", prudent: "·", faux: "✗ FAUX", panne: "⚠ panne" }[verdict];
    console.log(`  ${String(rang + 1).padStart(4)} ${marque} ${photo.code}${rendu && rendu !== photo.code ? ` (rendu : ${rendu})` : ""}`);
  }

  const bilan = bilanDe(lignes);
  writeFileSync(RAPPORT, JSON.stringify({ bilan, lignes }, null, 2));
  console.log(
    `\n  Juste : ${bilan.juste}   Prudent : ${bilan.prudent}   FAUX : ${bilan.faux}   Panne : ${bilan.panne}` +
      `   (la bonne fiche parmi les 3 premières pistes : ${bilan.dansLesPistes}/${bilan.total})` +
      `\n  Détail : ${RAPPORT}\n`
  );
  console.log(bilan.livrable ? "✅ Aucune réponse fausse affirmée.\n" : "❌ Le diagnostic n'est pas livrable en l'état.\n");
  process.exit(bilan.livrable ? 0 : 1);
}

main().catch((e) => {
  console.error("\n❌ La mesure s'est arrêtée :", e);
  process.exit(1);
});
