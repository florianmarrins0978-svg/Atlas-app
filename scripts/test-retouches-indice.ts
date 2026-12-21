// LE MICRO DU DEVIS ÉCOUTE AVEC SES MOTS, comme la dictée du chantier.
//
// Trouvé le 16 décembre 2026 en cherchant pourquoi « photinia » s'entendait
// mal : `lireRetouchesDictees` appelait le transcripteur sans indice, et
// celui-ci soufflait le seul fond de langue. « Ajoute une taille de photinia »
// s'écoutait donc sans sa grille ni ses mots, alors que la dictée du chantier
// les portait (`indicePourDictee`).

import assert from "node:assert/strict";
import { temoinWebm } from "./_temoins-audio";
import { _reinitialiserEnvPourTests } from "../src/server/env";

async function main() {
  // La suite pose elle-même le fournisseur qu'elle éprouve : la batterie ne
  // pose ni le transcripteur OpenAI ni sa clé, et le modèle reste celui de
  // développement, pour que rien ne parte sur le réseau.
  process.env.DATABASE_URL ??= "postgresql://essai:essai@localhost:5432/essai";
  process.env.TRANSCRIPTION_PROVIDER = "openai";
  process.env.OPENAI_API_KEY = "cle-openai-de-test";
  process.env.LLM_PROVIDER = "dev";
  _reinitialiserEnvPourTests();
  const { lireRetouchesDictees } = await import("../src/server/ai/services/retouches-devis-service");

  const fetchDOrigine = globalThis.fetch;
  let souffle: FormDataEntryValue | null = null;
  globalThis.fetch = (async (url: unknown, init?: { body?: unknown }) => {
    if (String(url).includes("/audio/transcriptions")) {
      souffle = (init?.body as FormData).get("prompt");
      return new Response(JSON.stringify({ text: "Ajoute une taille de photinia." }), { status: 200 });
    }
    return fetchDOrigine(url as string, init as RequestInit);
  }) as typeof fetch;
  try {
    const indice = "Vocabulaire attendu (travaux paysagers) : désherbage, Photinia.";
    await lireRetouchesDictees(Buffer.from(temoinWebm()), [], null, indice);
    assert.equal(souffle, indice, `le micro du devis a soufflé « ${souffle} »`);
    console.log("✅ Le micro du devis souffle ses mots au transcripteur.");
  } finally {
    globalThis.fetch = fetchDOrigine;
  }
}
main().catch((e) => {
  console.error(`❌ ${e instanceof Error ? e.message : e}`);
  process.exit(1);
});
