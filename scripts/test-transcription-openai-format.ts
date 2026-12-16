// CHAQUE SON QUE LA PORTE ACCEPTE PART CHEZ OPENAI SOUS UN NOM QU'IL LIT.
//
// **Trouvé le 16 décembre 2026, en dictant pour de bon** (clé OpenAI posée sur
// l'environnement de l'agent) : un MP3 revenait « HTTP 400 ». La porte
// (`decrireAudioEntrant`) accepte webm, m4a, ogg, wav, flac, mp3 et aac, lus
// dans les octets ; le fournisseur, lui, refaisait l'extension depuis le type
// annoncé, avec sa propre table à deux cases (webm, mp4) : tout le reste partait
// en « note.audio », et OpenAI refuse un fichier dont il ne lit pas le nom. Une
// dictée de Firefox (ogg) ou un son importé (mp3, wav) échouait donc, chaque
// fois, sur un format que Cause venait d'accepter.
//
// Ce qui est tenu ici : le nom envoyé porte l'extension du format LU DANS LES
// OCTETS, et c'est une extension de la liste d'OpenAI. L'aac brut n'y est pas :
// il se dit à part, plus bas, et n'est pas éprouvé chez le fournisseur.

import assert from "node:assert/strict";
import {
  temoinWebm,
  temoinM4aIphone,
  temoinMp4Isom,
  temoinOggOpus,
  temoinWav,
  temoinFlac,
  temoinMp3AvecId3,
  temoinMp3SansId3,
} from "./_temoins-audio";
import { fournisseurTranscriptionOpenAI } from "../src/server/ai/providers/transcription/openai";
import { rienNEstFacture } from "../src/server/ai/errors";

// Les extensions qu'OpenAI lit pour une transcription.
const LUES_PAR_OPENAI = ["flac", "m4a", "mp3", "mp4", "mpeg", "mpga", "oga", "ogg", "wav", "webm"];

let echecs = 0;
async function essai(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}\n    ${e instanceof Error ? e.message : e}`);
  }
}

/** Le nom du fichier que le fournisseur envoie pour ces octets. */
async function nomEnvoye(octets: Uint8Array, typeAnnonce: string): Promise<string> {
  const fetchDOrigine = globalThis.fetch;
  let nom = "";
  globalThis.fetch = (async (_url: unknown, init?: { body?: unknown }) => {
    const fichier = (init?.body as FormData).get("file");
    nom = fichier instanceof File ? fichier.name : "";
    return new Response(JSON.stringify({ text: "Pose de pavés." }), { status: 200 });
  }) as typeof fetch;
  try {
    const r = await fournisseurTranscriptionOpenAI.transcrire(Buffer.from(octets), typeAnnonce, "indice");
    assert.ok(r.succes, "la transcription simulée doit réussir");
    return nom;
  } finally {
    globalThis.fetch = fetchDOrigine;
  }
}

async function main() {
  process.env.OPENAI_API_KEY ||= "cle-d-essai";
  console.log("=== Un son accepté part sous un nom qu'OpenAI lit ===");

  const sons: [string, () => Uint8Array, string, string][] = [
    ["un webm de Chrome", temoinWebm, "audio/webm;codecs=opus", "webm"],
    ["un m4a d'iPhone", temoinM4aIphone, "audio/mp4", "m4a"],
    ["un mp4 isom", temoinMp4Isom, "audio/mp4", "m4a"],
    ["un ogg de Firefox", temoinOggOpus, "audio/ogg;codecs=opus", "ogg"],
    ["un wav importé", temoinWav, "audio/wav", "wav"],
    ["un flac importé", temoinFlac, "audio/flac", "flac"],
    ["un mp3 importé, avec étiquette", temoinMp3AvecId3, "audio/mpeg", "mp3"],
    ["un mp3 importé, sans étiquette", temoinMp3SansId3, "audio/mpeg", "mp3"],
  ];
  for (const [nom, temoin, type, attendue] of sons) {
    await essai(`${nom} part en « .${attendue} »`, async () => {
      const envoye = await nomEnvoye(temoin(), type);
      const extension = envoye.split(".").pop() ?? "";
      assert.ok(LUES_PAR_OPENAI.includes(extension), `envoyé « ${envoye} » : OpenAI ne lit pas « .${extension} »`);
      assert.equal(extension, attendue, `envoyé « ${envoye} »`);
    });
  }

  await essai("le type annoncé ne décide pas : un ogg annoncé « audio/webm » part en « .ogg »", async () => {
    const envoye = await nomEnvoye(temoinOggOpus(), "audio/webm");
    assert.equal(envoye.split(".").pop(), "ogg", `envoyé « ${envoye} »`);
  });

  // **Ce qui n'est pas du son ne part pas, et ne se paie pas.** Le compteur
  // compte toute issue qu'il ne sait pas « non traitée » (`rienNEstFacture`,
  // 16 décembre 2026) : un refus posé AVANT l'envoi, nommé comme une réponse
  // illisible, aurait été facturé à l'artisan pour un appel jamais parti.
  await essai("des octets qui ne sont pas du son ne partent pas, et ne se facturent pas", async () => {
    const fetchDOrigine = globalThis.fetch;
    let parti = false;
    globalThis.fetch = (async () => {
      parti = true;
      return new Response(JSON.stringify({ text: "x" }), { status: 200 });
    }) as typeof fetch;
    try {
      const r = await fournisseurTranscriptionOpenAI.transcrire(Buffer.from("pas-du-son"), "audio/webm", "indice");
      assert.ok(!r.succes, "des octets illisibles ne doivent pas donner de texte");
      assert.equal(parti, false, "rien ne doit partir chez le fournisseur");
      assert.ok(rienNEstFacture(r.erreur), `refus « ${r.erreur.type} » : il serait compté à l'artisan`);
    } finally {
      globalThis.fetch = fetchDOrigine;
    }
  });

  console.log(`\n${echecs === 0 ? "✅" : "❌"} ${8 + 2 - echecs} réussi(s), ${echecs} échec(s).`);
  if (echecs > 0) process.exit(1);
}
main();
