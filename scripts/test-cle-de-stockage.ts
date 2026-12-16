// Une clé de stockage ne sort jamais du dossier de stockage.
//
// ─────────────────────────────────────────────────────────────────────────────
// **CE QUE CETTE SUITE PROTÈGE, ET CE QUI L'A RENDUE NÉCESSAIRE.**
//
// Audit du 23 août 2026. `local-storage.ts` portait ce commentaire :
//
//   « storageKey ne contient que des segments alphanumériques […] jamais
//     construits à partir d'une entrée utilisateur brute — pas de risque de
//     traversée de répertoire. »
//
// **C'était faux, et c'est justement pour ça que personne ne l'avait vu** : on
// relit un commentaire rassurant et l'on passe. `path.join` résout les `..`, et
// le dossier passé à `enregistrerObjet` porte un identifiant venu d'une action
// serveur. L'adaptateur S3 assainissait depuis toujours ; deux implémentations
// du même contrat, une seule prudente, et c'est la faible qui sert sur le banc.
//
// Ni base, ni réseau — on écrit dans un dossier d'essai et on regarde où les
// octets atterrissent.

import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

let echecs = 0;
async function essai(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}`);
    console.log(`    ${(e as Error).message}`);
  }
}

async function main() {
  // Le module lit `process.cwd()` à l'import : on l'y amène avant de le charger.
  const bac = mkdtempSync(path.join(tmpdir(), "atlas-stockage-"));
  const departCwd = process.cwd();
  process.chdir(bac);
  const stockage = await import("../src/server/storage/local-storage");

  console.log("=== Une clé de stockage reste dans son dossier ===\n");

  // ─── D'abord : le rangement ORDINAIRE marche encore ──────────────────────

  await essai("une photo ordinaire se range, se relit, et porte sa somme", async () => {
    const octets = Buffer.from("des octets de photo");
    const objet = await stockage.enregistrerObjet("chantiers/abc/photos", octets, ".jpg");
    assert.match(objet.storageKey, /^chantiers\/abc\/photos\/[0-9a-f-]+\.jpg$/);
    assert.equal(objet.tailleOctets, octets.length);
    const relu = await stockage.lireObjet(objet.storageKey);
    assert.equal(relu.toString(), "des octets de photo");
    // Et le fichier est bien SOUS `.storage`, pas ailleurs.
    assert.ok(existsSync(path.join(bac, ".storage", objet.storageKey)));
  });

  // ─── LA TRAVERSÉE ────────────────────────────────────────────────────────

  await essai("UN DOSSIER QUI REMONTE EST REFUSÉ — rien n'est écrit dehors", async () => {
    const dehors = path.join(bac, "vole.jpg");
    await assert.rejects(
      () => stockage.enregistrerObjet("../..", Buffer.from("hors du bac"), ".jpg"),
      /hors du dossier de stockage/,
      "une clé remontante a été acceptée"
    );
    assert.ok(!existsSync(dehors), "un fichier a été écrit hors du dossier de stockage");
  });

  await essai("toutes les formes de remontée sont refusées", async () => {
    const formes = [
      "../../../../tmp",
      "chantiers/../../../../tmp",
      "chantiers/./../../..",
      "..",
      "../.storage-voisin",
    ];
    for (const dossier of formes) {
      await assert.rejects(
        () => stockage.enregistrerObjet(dossier, Buffer.from("x"), ".jpg"),
        /hors du dossier de stockage/,
        `« ${dossier} » est passé`
      );
    }
  });

  await essai("ON NE LIT PAS DAVANTAGE UN FICHIER DU DEHORS", async () => {
    // Le vrai danger de lecture : une clé forgée qui pointerait sur un secret.
    await assert.rejects(
      () => stockage.lireObjet("../../../../etc/passwd"),
      /hors du dossier de stockage/,
      "une lecture hors du dossier a été acceptée"
    );
  });

  await essai("et on n'en SUPPRIME pas un non plus", async () => {
    const temoin = path.join(bac, "ne-pas-effacer.txt");
    const { writeFileSync } = await import("node:fs");
    writeFileSync(temoin, "je dois survivre");
    await assert.rejects(
      () => stockage.supprimerObjet("../ne-pas-effacer.txt"),
      /hors du dossier de stockage/
    );
    assert.equal(readFileSync(temoin, "utf-8"), "je dois survivre");
  });

  await essai("un point tout seul dans un nom ne gêne pas", async () => {
    // Le refus doit porter sur la REMONTÉE, pas sur le caractère `.` — sans
    // quoi une extension ou un dossier daté deviendrait impossible.
    const objet = await stockage.enregistrerObjet("entreprises/a.b/tickets", Buffer.from("x"), ".jpg");
    assert.ok(objet.storageKey.startsWith("entreprises/a.b/tickets/"));
  });

  process.chdir(departCwd);
  rmSync(bac, { recursive: true, force: true });

  // ─── LES DEUX STOCKAGES RENDENT LA MÊME CLÉ ──────────────────────────────
  //
  // **Sa plainte du 16 décembre 2026 :** *« j'ai essayé de scanner un ticket de
  // gasoil, ça ne fonctionne plus »*, depuis le passage sur Scaleway. Le
  // stockage S3 y sert, et il rendait `entreprises_<id>_tickets/<uuid>.jpg`
  // quand le stockage local rend `entreprises/<id>/tickets/<uuid>.jpg`. Quatre
  // contrôles d'appartenance attendaient la seconde forme : le ticket, le
  // papier de véhicule, la facture faite ailleurs étaient lus, puis refusés à
  // l'enregistrement. Aucune suite ne faisait tourner l'adaptateur S3.
  console.log("\n=== Le stockage S3 range comme le stockage local ===\n");

  process.env.STORAGE_PROVIDER = "s3";
  process.env.STORAGE_S3_BUCKET ??= "essai";
  process.env.STORAGE_S3_ACCESS_KEY_ID ??= "essai";
  process.env.STORAGE_S3_SECRET_ACCESS_KEY ??= "essai";
  process.env.STORAGE_S3_ENDPOINT ??= "http://127.0.0.1:9";
  process.env.DATABASE_URL ??= "postgresql://essai@127.0.0.1:9/essai";
  // Aucun octet ne part : l'envoi est remplacé, on regarde la CLÉ demandée.
  const { S3Client } = await import("@aws-sdk/client-s3");
  const envoyees: string[] = [];
  S3Client.prototype.send = (async (commande: { input: { Key?: string } }) => {
    if (commande.input.Key) envoyees.push(commande.input.Key);
    return {};
  }) as unknown as typeof S3Client.prototype.send;
  const s3 = await import("../src/server/storage/s3-storage");
  const entreprise = "3f1c2b8e-0d4a-4c5e-9b7f-1a2b3c4d5e6f";

  await essai("UN TICKET RANGÉ SUR S3 PORTE LA CLÉ QUE LE CONTRÔLE ATTEND", async () => {
    const objet = await s3.enregistrerObjet(`entreprises/${entreprise}/tickets`, Buffer.from("x"), ".jpg");
    assert.match(objet.storageKey, new RegExp(`^entreprises/${entreprise}/tickets/[0-9a-f-]+\\.jpg$`));
    assert.equal(envoyees.at(-1), objet.storageKey, "la clé rendue n'est pas celle envoyée au compartiment");
  });

  await essai("S3 refuse aussi un dossier qui remonte", async () => {
    for (const dossier of ["../..", "chantiers/../../x", "..", "a//b", ""]) {
      await assert.rejects(
        () => s3.enregistrerObjet(dossier, Buffer.from("x"), ".jpg"),
        /hors du dossier de stockage/,
        `« ${dossier} » est passé`
      );
    }
  });

  // ─── ET LA CLÉ RANGÉE EST RECONNUE PAR CEUX QUI LA VÉRIFIENT ─────────────
  //
  // Le ticket, le papier de véhicule et la facture faite ailleurs demandent
  // tous la même chose à une clé revenue du navigateur : « est-elle dans mon
  // dossier ? ». Une seule réponse, pour les deux stockages.
  console.log("\n=== Une clé rangée est reconnue, celle d'un autre ne l'est pas ===\n");
  const { cleDuDossier } = await import("../src/lib/cle-de-stockage");
  const tickets = `entreprises/${entreprise}/tickets`;

  await essai("la clé que S3 vient de ranger est reconnue dans son dossier", async () => {
    const objet = await s3.enregistrerObjet(tickets, Buffer.from("x"), ".jpg");
    assert.ok(cleDuDossier(objet.storageKey, tickets));
  });

  await essai("et celle du stockage local aussi, dans le même dossier", async () => {
    // Le module a retenu son dossier à l'import : il y range, et on l'efface.
    const objet = await stockage.enregistrerObjet(tickets, Buffer.from("x"), ".jpg");
    rmSync(bac, { recursive: true, force: true });
    assert.ok(cleDuDossier(objet.storageKey, tickets));
  });

  await essai("le dossier d'une autre entreprise, un autre dossier, une remontée : refusés", async () => {
    const autre = "9e8d7c6b-5a49-4382-a1b0-c9d8e7f6a5b4";
    const refusees: unknown[] = [
      `entreprises/${autre}/tickets/1b2c.jpg`,
      `entreprises/${entreprise}/vehicules/1b2c.jpg`,
      `entreprises/${entreprise}/tickets/../../${autre}/tickets/1b2c.jpg`,
      `entreprises/${entreprise}/tickets/sous/1b2c.jpg`,
      `entreprises/${entreprise}/tickets/`,
      `entreprises/${entreprise}/tickets/..`,
      `entreprises/${entreprise}/tickets`,
      `entreprises/${entreprise}/ticketsX/1b2c.jpg`,
      `entreprises_${entreprise}_tickets/1b2c.jpg`,
      null,
      undefined,
      42,
    ];
    for (const cle of refusees) assert.equal(cleDuDossier(cle, tickets), false, `« ${String(cle)} » est passée`);
  });

  await essai("un dossier demandé qui remonte ne reconnaît rien", async () => {
    assert.equal(cleDuDossier("../x/1b2c.jpg", "../x"), false);
    assert.equal(cleDuDossier("/1b2c.jpg", ""), false);
  });

  console.log("");
  console.log(`Clé de stockage — ${echecs} échec(s).`);
  process.exit(echecs > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
