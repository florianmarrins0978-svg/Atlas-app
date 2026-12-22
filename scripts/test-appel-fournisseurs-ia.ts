import assert from "node:assert/strict";
import http from "node:http";
import { AddressInfo } from "node:net";
import { _reinitialiserEnvPourTests } from "../src/server/env";
import { z } from "zod";
import { CARACTERES_PAR_JETON, reponseCoupeeAuPlafond } from "./_modele-qui-ecrit";
import { temoinWebm } from "./_temoins-audio";
import type { MessageConversation } from "../src/server/ai/providers/llm/interface";

// **Ce qui part réellement chez le fournisseur, et ce qu'on comprend de sa réponse.**
//
// Deux fournisseurs réels vivent dans ce dépôt, et aucune suite ne les avait
// jamais fait parler : les éprouver supposait une vraie clé, un vrai appel, et
// de le payer. Résultat, `openai.ts` a passé des semaines à répondre
// « non implémenté » sans que rien ne le signale, pendant que le patron
// croyait son IA branchée.
//
// La parade est un serveur local qui joue le fournisseur. Les adresses sont
// détournées par `ANTHROPIC_BASE_URL` / `OPENAI_BASE_URL` — surcharges qui
// n'existent que pour ça. Ce que cette suite éprouve vraiment :
//
//   1. la clé part dans le BON en-tête — `x-api-key` chez Anthropic,
//      `Authorization: Bearer` chez OpenAI. Les intervertir donne un 401 que
//      rien ne distingue d'une mauvaise clé ;
//   2. la réponse est comprise, y compris l'appel d'outil, dont la forme
//      diffère d'un fournisseur à l'autre (objet chez l'un, texte JSON chez
//      l'autre) ;
//   3. les pannes désignent le bon coupable — clé refusée, quota, réponse
//      illisible — au lieu d'un « fournisseur indisponible » passe-partout.
//
// Ce qu'elle NE prouve pas, et qu'il faut dire : qu'une vraie clé fonctionne
// chez le vrai fournisseur. Cela ne s'éprouve qu'avec une clé, par
// `npm run verifier:ia -- --reseau`.

let echecs = 0;
async function cas(nom: string, verifier: () => Promise<void>) {
  try {
    await verifier();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

/** Ce que le serveur a écrit dans son journal pendant cet appel. */
async function journalPendant(appeler: () => Promise<unknown>): Promise<string> {
  const lignes: string[] = [];
  const vrais = { error: console.error, warn: console.warn };
  const noter = (...args: unknown[]) => lignes.push(args.map((a) => (typeof a === "string" ? a : JSON.stringify(a))).join(" "));
  console.error = noter;
  console.warn = noter;
  try {
    await appeler();
  } finally {
    Object.assign(console, vrais);
  }
  return lignes.join("\n");
}

type Recue = { chemin: string; entetes: http.IncomingHttpHeaders; corps: string };

/** `corps` peut se composer d'après la requête reçue : c'est ainsi qu'un plafond coupe pour de vrai. */
let prochaine: { statut: number; corps: unknown | string | ((recu: string) => unknown) } = { statut: 200, corps: {} };
let derniere: Recue | null = null;

const serveur = http.createServer((req, res) => {
  const morceaux: Buffer[] = [];
  req.on("data", (c) => morceaux.push(c));
  req.on("end", () => {
    derniere = { chemin: req.url ?? "", entetes: req.headers, corps: Buffer.concat(morceaux).toString("utf8") };
    res.writeHead(prochaine.statut, { "Content-Type": "application/json" });
    const corps = typeof prochaine.corps === "function" ? prochaine.corps(derniere.corps) : prochaine.corps;
    res.end(typeof corps === "string" ? corps : JSON.stringify(corps));
  });
});

/** Un modèle qui écrit `texte`, coupé par le plafond que la requête porte. */
const modeleQuiEcrit = (texte: string) => (recu: string) => reponseCoupeeAuPlafond(texte, recu);

/** Un vrai modèle devant un ticket de `n` lignes d'articles : l'en-tête, ou la recopie, selon ce qu'on lui demande. */
const modeleDevantUnTicket = (n: number) => (recu: string) => reponseCoupeeAuPlafond(recu.includes("Recopie ce papier") ? recopieDUnTicket(n) : ENTETE_DU_TICKET, recu);

const ENTETE_DU_TICKET = JSON.stringify({ fournisseur: "SARL GARAGE DU PORT", date_ecrite: "21/12/2026", date: "2026-12-21", total_ttc: 10, taux_tva: 20, tva: 1.67, nature: "carburant", autoliquidation: false }, null, 4);

/** La recopie d'un ticket, telle que le modèle la met en page. */
function recopieDUnTicket(n: number): string {
  const lignes = [
    { g: "SARL GARAGE DU PORT", d: null },
    { g: "STATION SERVICE", d: null },
    { g: "17000 VILLE D EXEMPLE", d: null },
    { g: "tel 05.00.00.00.00", d: null },
    { g: "Siret 00000000000000", d: null },
    { g: "*****************************", d: null },
    ...Array.from({ length: n }, (_, i) => ({ g: `(${i + 1}) Gazole pre 20,00%`, d: "10,00 €" })),
    { g: "x 4,82L 2,075€/L.", d: null },
    { g: "==========", d: null },
    { g: "Total HT", d: "8,33 €" },
    { g: "Total TVA 20,00%", d: "1,67 €" },
    { g: "==========", d: null },
    { g: "Total TTC", d: "10,00 €" },
    { g: "1 article", d: null },
    { g: "CB", d: "10,00 €" },
    { g: "ESPECE RENDUE", d: "0,00 €" },
    { g: "*****************************", d: null },
    { g: "Date", d: "21/12/2026" },
    { g: "Heure", d: "11:35" },
    { g: "Ticket", d: "202600000001" },
    { g: "garageduport.exemple.fr", d: null },
  ];
  return JSON.stringify({ lignes }, null, 4);
}

async function main() {
  await new Promise<void>((resolve) => serveur.listen(0, "127.0.0.1", resolve));
  const port = (serveur.address() as AddressInfo).port;
  const adresse = `http://127.0.0.1:${port}`;

  process.env.DATABASE_URL ??= "postgresql://essai:essai@localhost:5432/essai";
  process.env.ANTHROPIC_API_KEY = "cle-anthropic-de-test";
  process.env.OPENAI_API_KEY = "cle-openai-de-test";
  process.env.ANTHROPIC_BASE_URL = adresse;
  process.env.OPENAI_BASE_URL = adresse;
  delete process.env.LLM_PROVIDER;
  delete process.env.TRANSCRIPTION_PROVIDER;
  _reinitialiserEnvPourTests();

  // Importés APRÈS l'environnement : ils lisent la configuration au premier
  // appel, et une importation trop tôt figerait les adresses officielles.
  const { fournisseurLLMAnthropic } = await import("../src/server/ai/providers/llm/anthropic");
  const { fournisseurLLMOpenAI } = await import("../src/server/ai/providers/llm/openai");
  const { fournisseurTranscriptionOpenAI } = await import("../src/server/ai/providers/transcription/openai");

  // Un vrai schéma : celui qui part au modèle en est désormais DÉDUIT
  // (`schema-outils.ts`), il ne peut plus être un leurre.
  const OUTILS = [
    { nom: "ProposerModifications", description: "Propose des modifications", schema: z.object({ texteIntroduction: z.string() }) },
  ];

  // **Un outil appelé deux fois dans la même question** : c'est ce que fait la
  // boucle de correction, et « Huguette Groupiron » le demande d'elle-même.
  const DEUX_FOIS_LE_MEME: MessageConversation[] = [
    { role: "user", contenu: "Huguette Groupiron" },
    { role: "outil", id: "a1", outil: "LireClients", parametres: { motCle: "Huguette" }, resultat: { clients: [] } },
    { role: "outil", id: "a2", outil: "LireClients", parametres: { motCle: "Groupiron" }, resultat: { clients: [1] } },
    { role: "outil", id: "a3", outil: "LireClients", parametres: { motCle: "Groupirone" }, resultat: { clients: [] } },
  ];

  console.log("=== Anthropic : ce qui part, et ce qui revient ===");

  await cas("la clé part dans x-api-key, avec la version d'API", async () => {
    prochaine = { statut: 200, corps: { content: [{ type: "text", text: "Bonjour" }] } };
    const r = await fournisseurLLMAnthropic.genererTexte("Tu es un assistant.", "Dis bonjour.");
    assert.ok(r.succes, "L'appel aurait dû réussir.");
    assert.equal(derniere?.chemin, "/v1/messages");
    assert.equal(derniere?.entetes["x-api-key"], "cle-anthropic-de-test");
    assert.equal(derniere?.entetes["anthropic-version"], "2023-06-01");
    // La clé ne doit PAS partir aussi ailleurs : deux en-têtes d'authentification
    // valent une fuite de plus, sans aucun bénéfice.
    assert.equal(derniere?.entetes["authorization"], undefined);
  });

  await cas("le texte dicté part bien dans le corps de la requête", async () => {
    prochaine = { statut: 200, corps: { content: [{ type: "text", text: "ok" }] } };
    await fournisseurLLMAnthropic.genererTexte("système", "Taille de haie de laurier, 20 mètres.");
    const corps = JSON.parse(derniere!.corps);
    assert.equal(corps.messages[0].content, "Taille de haie de laurier, 20 mètres.");
    assert.equal(corps.system, "système");
  });

  await cas("un appel d'outil est reconnu et ses paramètres lus", async () => {
    prochaine = {
      statut: 200,
      corps: { content: [{ type: "tool_use", id: "x", name: "ProposerModifications", input: { texteIntroduction: "Voici" } }] },
    };
    const r = await fournisseurLLMAnthropic.genererAvecOutils!("s", [{ role: "user", contenu: "vas-y" }], OUTILS);
    assert.ok(r.succes && r.type === "appel_outil", "Devrait être un appel d'outil.");
    assert.equal(r.appels[0].outil, "ProposerModifications");
    assert.deepEqual(r.appels[0].parametres, { texteIntroduction: "Voici" });
  });

  await cas("deux recherches demandées d'un coup reviennent toutes les deux", async () => {
    prochaine = {
      statut: 200,
      corps: {
        content: [
          { type: "tool_use", id: "t1", name: "LireClients", input: { motCle: "Groupiron" } },
          { type: "tool_use", id: "t2", name: "RechercherLignesDevis", input: { client: "Groupiron" } },
        ],
      },
    };
    const r = await fournisseurLLMAnthropic.genererAvecOutils!("s", [{ role: "user", contenu: "x" }], OUTILS);
    assert.ok(r.succes && r.type === "appel_outil", `Devrait être un appel d'outil : ${JSON.stringify(r)}`);
    assert.deepEqual(
      r.appels.map((a) => [a.id, a.outil]),
      [["t1", "LireClients"], ["t2", "RechercherLignesDevis"]],
      "la seconde recherche était jetée"
    );
  });

  await cas("un outil appelé deux fois garde ses identifiants et ce qu'il a demandé", async () => {
    prochaine = { statut: 200, corps: { content: [{ type: "text", text: "ok" }] } };
    await fournisseurLLMAnthropic.genererAvecOutils!("s", DEUX_FOIS_LE_MEME, OUTILS);
    const corps = JSON.parse(derniere!.corps) as { messages: { role: string; content: unknown }[] };
    const blocs = corps.messages.flatMap((m) => (Array.isArray(m.content) ? m.content : [])) as {
      type: string;
      id?: string;
      tool_use_id?: string;
      input?: unknown;
    }[];
    const ids = blocs.filter((b) => b.type === "tool_use").map((b) => b.id);
    assert.equal(new Set(ids).size, 3, `identifiants en double, refusés par Anthropic : ${ids.join(", ")}`);
    assert.deepEqual(
      blocs.filter((b) => b.type === "tool_use").map((b) => b.input),
      [{ motCle: "Huguette" }, { motCle: "Groupiron" }, { motCle: "Groupirone" }],
      "le modèle relisait ses recherches sans savoir ce qu'il avait demandé"
    );
    // Trois appels du même tour : UN message assistant, UN message de résultats.
    assert.deepEqual(
      corps.messages.map((m) => m.role),
      ["user", "assistant", "user"],
      "chaque appel du tour doit partir dans le même message"
    );
  });

  await cas("une clé refusée est nommée pour ce qu'elle est", async () => {
    prochaine = { statut: 401, corps: { error: { message: "invalid x-api-key" } } };
    const r = await fournisseurLLMAnthropic.genererTexte("s", "m");
    assert.ok(!r.succes);
    assert.equal(r.erreur.type, "cle_api_refusee");
    assert.match(r.erreur.message, /ANTHROPIC_API_KEY/, "Le message doit nommer la variable à corriger.");
  });

  await cas("un quota dépassé n'est pas confondu avec une panne", async () => {
    prochaine = { statut: 429, corps: {} };
    const r = await fournisseurLLMAnthropic.genererTexte("s", "m");
    assert.ok(!r.succes);
    assert.equal(r.erreur.type, "quota_depasse");
  });

  // **Le compte du fournisseur sans crédit — 16 décembre 2026.** Anthropic le
  // dit par un 400 dont seul le message parle (le type est celui d'une
  // requête mal formée). Rendu « Erreur du fournisseur (400). », il ne disait
  // ni à lui ni au journal qu'il fallait recharger le compte : le scan de son
  // ticket « ne fonctionnait plus », et rien ne disait pourquoi.
  const ANTHROPIC_SANS_CREDIT = {
    type: "error",
    error: {
      type: "invalid_request_error",
      message: "Your credit balance is too low to access the Anthropic API. Please go to Plans & Billing to upgrade or purchase credits.",
    },
  };
  await cas("Anthropic sans crédit : nommé pour ce qu'il est, sur les trois chemins", async () => {
    prochaine = { statut: 400, corps: ANTHROPIC_SANS_CREDIT };
    const texte = await fournisseurLLMAnthropic.genererTexte("s", "m");
    const image = await fournisseurLLMAnthropic.lireImages!("s", "c", [{ base64: "AAAA", mimeType: "image/jpeg" }], { maxTokens: 100 });
    const outils = await fournisseurLLMAnthropic.genererAvecOutils!("s", [{ role: "user", contenu: "x" }], OUTILS);
    for (const r of [texte, image, outils]) {
      assert.ok(!r.succes);
      assert.equal(r.erreur.type, "credit_fournisseur_epuise");
      assert.match(r.erreur.message, /Anthropic/, "Le message doit nommer le compte à recharger.");
    }
  });

  await cas("un 400 ordinaire d'Anthropic n'est pas pris pour un compte vide", async () => {
    prochaine = { statut: 400, corps: { type: "error", error: { type: "invalid_request_error", message: "messages: field required" } } };
    const r = await fournisseurLLMAnthropic.genererTexte("s", "m");
    assert.ok(!r.succes);
    assert.notEqual(r.erreur.type, "credit_fournisseur_epuise");
  });

  await cas("une réponse vide ne devient pas un devis vide", async () => {
    prochaine = { statut: 200, corps: { content: [] } };
    const r = await fournisseurLLMAnthropic.genererTexte("s", "m");
    assert.ok(!r.succes);
    assert.equal(r.erreur.type, "reponse_invalide");
  });

  console.log("\n=== OpenAI : le fournisseur qui n'était qu'une ébauche ===");

  await cas("il appelle pour de bon, avec la clé en Bearer", async () => {
    prochaine = { statut: 200, corps: { choices: [{ message: { content: "Bonjour" } }] } };
    const r = await fournisseurLLMOpenAI.genererTexte("s", "Dis bonjour.");
    assert.ok(r.succes, `Devrait réussir — l'ébauche répondait « non implémenté ». Reçu : ${JSON.stringify(r)}`);
    assert.equal(r.texte, "Bonjour");
    assert.equal(derniere?.chemin, "/v1/chat/completions");
    assert.equal(derniere?.entetes["authorization"], "Bearer cle-openai-de-test");
    assert.equal(derniere?.entetes["x-api-key"], undefined);
  });

  await cas("les paramètres d'outil, qui arrivent en TEXTE, sont relus en objet", async () => {
    prochaine = {
      statut: 200,
      corps: {
        choices: [
          {
            message: {
              tool_calls: [{ id: "1", function: { name: "ProposerModifications", arguments: '{"texteIntroduction":"Voici"}' } }],
            },
          },
        ],
      },
    };
    const r = await fournisseurLLMOpenAI.genererAvecOutils!("s", [{ role: "user", contenu: "vas-y" }], OUTILS);
    assert.ok(r.succes && r.type === "appel_outil", `Devrait être un appel d'outil : ${JSON.stringify(r)}`);
    assert.deepEqual(r.appels[0].parametres, { texteIntroduction: "Voici" });
  });

  await cas("OpenAI : plusieurs appels d'un coup, et des identifiants qui ne se répètent pas", async () => {
    prochaine = {
      statut: 200,
      corps: {
        choices: [
          {
            message: {
              tool_calls: [
                { id: "c1", function: { name: "LireClients", arguments: '{"motCle":"Groupiron"}' } },
                { id: "c2", function: { name: "LirePlanning", arguments: "{}" } },
              ],
            },
          },
        ],
      },
    };
    const r = await fournisseurLLMOpenAI.genererAvecOutils!("s", DEUX_FOIS_LE_MEME, OUTILS);
    assert.ok(r.succes && r.type === "appel_outil", `Devrait être un appel d'outil : ${JSON.stringify(r)}`);
    assert.deepEqual(r.appels.map((a) => a.outil), ["LireClients", "LirePlanning"]);
    const corps = JSON.parse(derniere!.corps) as {
      messages: { role: string; tool_calls?: { id: string; function: { arguments: string } }[]; tool_call_id?: string }[];
    };
    const appels = corps.messages.flatMap((m) => m.tool_calls ?? []);
    assert.equal(new Set(appels.map((a) => a.id)).size, 3, "identifiants en double");
    assert.equal(appels[1].function.arguments, '{"motCle":"Groupiron"}');
    assert.equal(corps.messages.filter((m) => m.role === "assistant").length, 1, "un seul tour pour trois appels");
  });

  await cas("des paramètres illisibles renvoient une erreur, jamais une exception", async () => {
    // C'est LE point de rupture propre à OpenAI : le JSON arrive en texte, et
    // un `JSON.parse` nu ferait remonter une pile d'exécution jusqu'à l'écran.
    prochaine = {
      statut: 200,
      corps: { choices: [{ message: { tool_calls: [{ id: "1", function: { name: "X", arguments: "{ceci n'est pas du JSON" } }] } }] },
    };
    const r = await fournisseurLLMOpenAI.genererAvecOutils!("s", [{ role: "user", contenu: "x" }], OUTILS);
    assert.ok(!r.succes);
    assert.equal(r.erreur.type, "reponse_invalide");
  });

  await cas("une clé OpenAI refusée nomme OPENAI_API_KEY", async () => {
    prochaine = { statut: 401, corps: {} };
    const r = await fournisseurLLMOpenAI.genererTexte("s", "m");
    assert.ok(!r.succes);
    assert.equal(r.erreur.type, "cle_api_refusee");
    assert.match(r.erreur.message, /OPENAI_API_KEY/);
  });

  // Le corps exact rendu par OpenAI le 16 décembre 2026 à la clé de cette
  // session : un 429, comme une limite de débit, que seul `type` distingue.
  // Une limite de débit passe en une minute ; un compte vide ne passe jamais.
  const OPENAI_SANS_CREDIT = {
    error: {
      message: "You have no credits remaining. Add credits to continue using the API at https://platform.openai.com/settings/organization/billing/.",
      type: "insufficient_quota",
      param: null,
      code: "credit_balance_exhausted",
    },
  };
  await cas("OpenAI sans crédit : ni une limite de débit, ni une panne", async () => {
    prochaine = { statut: 429, corps: OPENAI_SANS_CREDIT };
    const r = await fournisseurLLMOpenAI.genererTexte("s", "m");
    assert.ok(!r.succes);
    assert.equal(r.erreur.type, "credit_fournisseur_epuise");
    assert.match(r.erreur.message, /OpenAI/);
  });

  await cas("une limite de débit OpenAI reste un quota dépassé", async () => {
    prochaine = { statut: 429, corps: { error: { type: "requests", code: "rate_limit_exceeded", message: "Rate limit reached" } } };
    const r = await fournisseurLLMOpenAI.genererTexte("s", "m");
    assert.ok(!r.succes);
    assert.equal(r.erreur.type, "quota_depasse");
  });

  console.log("\n=== La dictée, envoyée pour être transcrite ===");

  await cas("la dictée sur un compte OpenAI sans crédit le dit", async () => {
    prochaine = { statut: 429, corps: OPENAI_SANS_CREDIT };
    const r = await fournisseurTranscriptionOpenAI.transcrire(Buffer.from(temoinWebm()));
    assert.ok(!r.succes);
    assert.equal(r.erreur.type, "credit_fournisseur_epuise");
    assert.match(r.erreur.message, /OpenAI/);
  });

  await cas("l'audio part vraiment, en français, à Whisper", async () => {
    prochaine = { statut: 200, corps: { text: "Taille de haie de laurier, 20 mètres linéaires." } };
    // Un vrai en-tête webm, suivi d'une marque qu'on retrouve dans l'envoi :
    // depuis le 16 décembre 2026, le fournisseur nomme le fichier d'après le
    // format LU dans les octets, et des octets qui ne sont pas du son ne
    // partent plus (`test-transcription-openai-format.ts`).
    const son = Buffer.concat([Buffer.from(temoinWebm()), Buffer.from("des-octets-audio")]);
    const r = await fournisseurTranscriptionOpenAI.transcrire(son);
    assert.ok(r.succes, `La transcription aurait dû réussir : ${JSON.stringify(r)}`);
    assert.equal(r.texte, "Taille de haie de laurier, 20 mètres linéaires.");
    assert.equal(derniere?.chemin, "/v1/audio/transcriptions");
    assert.match(derniere!.corps, /whisper-1/);
    assert.match(derniere!.corps, /name="language"[\s\S]*?fr/);
    assert.match(derniere!.corps, /des-octets-audio/, "Les octets de la dictée ne sont pas partis.");
    assert.match(derniere!.corps, /filename="note\.webm"/, "Le fichier ne part pas sous le nom de son format.");
  });

  await cas("une transcription vide n'est jamais présentée comme un texte", async () => {
    prochaine = { statut: 200, corps: {} };
    const r = await fournisseurTranscriptionOpenAI.transcrire(Buffer.from(temoinWebm()));
    assert.ok(!r.succes);
    assert.equal(r.erreur.type, "reponse_invalide");
  });

  console.log("\n=== Une réponse coupée par son plafond ===");

  const IMAGE = { base64: "AAAA", mimeType: "image/jpeg" };
  const PAGE = { base64: "AAAA", mimeType: "application/pdf" };
  const SIX_CHEMINS = [
    ["Anthropic, texte", () => fournisseurLLMAnthropic.genererTexte("s", "m")],
    ["Anthropic, conversation", () => fournisseurLLMAnthropic.genererAvecOutils!("s", [{ role: "user", contenu: "x" }], OUTILS)],
    ["Anthropic, image", () => fournisseurLLMAnthropic.lireImages!("s", "c", [IMAGE], { maxTokens: 100 })],
    ["OpenAI, texte", () => fournisseurLLMOpenAI.genererTexte("s", "m")],
    ["OpenAI, conversation", () => fournisseurLLMOpenAI.genererAvecOutils!("s", [{ role: "user", contenu: "x" }], OUTILS)],
    ["OpenAI, image", () => fournisseurLLMOpenAI.lireImages!("s", "c", [IMAGE], { maxTokens: 100 })],
  ] as const;

  await cas("coupée, elle se dit coupée ; entière, elle se dit entière, sur les six chemins", async () => {
    for (const [nom, appeler] of SIX_CHEMINS) {
      prochaine = { statut: 200, corps: modeleQuiEcrit("a".repeat(60_000)) };
      const coupee = await appeler();
      if (nom.endsWith("image")) {
        assert.ok(!coupee.succes && coupee.erreur.type === "reponse_coupee" && "debut" in coupee && coupee.debut?.startsWith("aaa"), `${nom} : une image lue à moitié passe pour lue`);
      } else {
        assert.equal(coupee.succes && "fin" in coupee && coupee.fin, "tronque", `${nom} : la coupure se perd en route`);
      }
      prochaine = { statut: 200, corps: modeleQuiEcrit("ok") };
      const entiere = await appeler();
      assert.ok(entiere.succes && (nom.endsWith("image") || ("fin" in entiere && entiere.fin === "complet")), nom);
    }
  });

  await cas("une coupure s'écrit au journal avec son plafond, chez les deux, conversation comprise", async () => {
    for (const [nom, appeler] of SIX_CHEMINS) {
      prochaine = { statut: 200, corps: modeleQuiEcrit("a".repeat(60_000)) };
      const journal = await journalPendant(appeler);
      assert.match(journal, /ia_reponse_coupee.*"plafond":(100|4096)/, nom);
      prochaine = { statut: 200, corps: modeleQuiEcrit("ok") };
      assert.doesNotMatch(await journalPendant(appeler), /ia_reponse_coupee/, nom);
    }
  });

  // **Son ticket de gazole du 22 décembre 2026.** Une vingtaine de lignes
  // imprimées, toutes recopiées : 561 jetons, pour un plafond resté à 512 du
  // temps où un ticket rendait cinq champs. Coupée au milieu d'une ligne, la
  // lecture entière était perdue, total compris, et l'écran disait « La
  // lecture n'a rien rendu d'exploitable. » Le total se demande désormais à
  // part : le ticket peut s'allonger, lui ne se fait plus couper.
  const { lireTicket } = await import("../src/server/ai/services/lire-ticket");
  const { regarderPhoto } = await import("../src/server/ai/services/regarder-photo");
  const { lireDevisFournisseur } = await import("../src/server/ai/services/lire-devis-fournisseur");
  const chezChacun = async (verifier: (nom: string) => Promise<void>) => {
    for (const nom of ["anthropic", "openai"]) {
      process.env.LLM_PROVIDER = nom;
      _reinitialiserEnvPourTests();
      try {
        await verifier(nom);
      } finally {
        delete process.env.LLM_PROVIDER;
        _reinitialiserEnvPourTests();
      }
    }
  };

  await cas("un ticket de gazole se lit en entier, chaque ligne comprise", async () => {
    assert.ok(ENTETE_DU_TICKET.length + recopieDUnTicket(1).length > 512 * CARACTERES_PAR_JETON, "cette réponse tenait dans l'ancien plafond : elle ne prouve rien");
    await chezChacun(async (nom) => {
      prochaine = { statut: 200, corps: modeleDevantUnTicket(1) };
      const r = await lireTicket([IMAGE]);
      assert.ok(r.ok, `${nom} : ${!r.ok ? r.raison : ""}`);
      assert.deepEqual([r.ticket.fournisseur, r.ticket.totalTtc, r.ticket.tvaDeductible, r.ticket.nature, r.ticket.reserve], ["SARL GARAGE DU PORT", 10, 1.67, "carburant", null], nom);
      assert.equal(r.ticket.lignes?.length, 21, nom);
    });
  });

  await cas("un morceau plus long que son plafond laisse le total aux autres, et dit que les lignes manquent", async () => {
    const LONG = { base64: "BBBB", mimeType: "image/jpeg" };
    await chezChacun(async (nom) => {
      prochaine = { statut: 200, corps: (recu: string) => modeleDevantUnTicket(recu.includes(LONG.base64) ? 400 : 1)(recu) };
      const r = await lireTicket([IMAGE, LONG]);
      assert.ok(r.ok, `${nom} : ${!r.ok ? r.raison : ""}`);
      assert.deepEqual([r.ticket.fournisseur, r.ticket.totalTtc, r.ticket.tvaDeductible], ["SARL GARAGE DU PORT", 10, 1.67], nom);
      assert.equal(r.ticket.lignes, null, "un ticket recopié à moitié passerait pour le ticket entier");
      assert.match(r.ticket.reserve ?? "", /lignes/, nom);
    });
  });

  // Une image se laisse recopier sans fin quand le modèle n'y voit rien : il
  // invente, et le total avec. Une page de PDF est nette : elle est longue.
  await cas("un papier d'un seul morceau trop long : la page d'un PDF garde son total, une image n'en propose aucun", async () => {
    await chezChacun(async (nom) => {
      prochaine = { statut: 200, corps: modeleDevantUnTicket(400) };
      const pdf = await lireTicket([PAGE]);
      assert.ok(pdf.ok, `${nom} : ${!pdf.ok ? pdf.raison : ""}`);
      assert.deepEqual([pdf.ticket.totalTtc, pdf.ticket.tvaDeductible, pdf.ticket.lignes], [10, 1.67, null], nom);
      assert.match(pdf.ticket.reserve ?? "", /lignes/, nom);
      const photo = await lireTicket([IMAGE]);
      assert.ok(!photo.ok && /ne se lit pas avec certitude/.test(photo.raison), nom);
    });
  });

  await cas("soixante-dix lignes sur une seule image : le total y est écrit, elles ne se gardent pas", async () => {
    await chezChacun(async (nom) => {
      prochaine = { statut: 200, corps: modeleDevantUnTicket(50) };
      const photo = await lireTicket([IMAGE]);
      assert.ok(photo.ok, `${nom} : ${!photo.ok ? photo.raison : ""}`);
      assert.deepEqual([photo.ticket.totalTtc, photo.ticket.lignes], [10, null], nom);
      const pdf = await lireTicket([PAGE]);
      assert.ok(pdf.ok && (pdf.ticket.lignes?.length ?? 0) > 60, nom);
    });
  });

  // Le même défaut, trouvé en cherchant ailleurs : la facture d'un fournisseur
  // plafonnée à 4 096 jetons, coupée vers la soixantième ligne.
  await cas("une facture fournisseur de 90 lignes se lit jusqu'à son total", async () => {
    const lignes = Array.from({ length: 90 }, (_, i) => ({ designation: `Vis inox 5x50 boîte de 100, ${i + 1}`, reference: `REF${10000 + i}`, quantite: "2", unite: "U", prix_unitaire_ht: "12,50", remise_pourcent: null }));
    const facture = JSON.stringify({ fournisseur: { nom: "MATERIAUX DU PORT", email: null, telephone: null }, lignes, total_ht: "2250,00", total_ttc: "2700,00" }, null, 2);
    assert.ok(facture.length > 4096 * CARACTERES_PAR_JETON, "cette facture tenait dans l'ancien plafond : elle ne prouve rien");
    await chezChacun(async (nom) => {
      prochaine = { statut: 200, corps: modeleQuiEcrit(facture) };
      const lu = await lireDevisFournisseur([PAGE], "fournisseur");
      assert.ok(lu.ok, `${nom} : ${!lu.ok ? lu.raison : ""}`);
      assert.deepEqual([lu.devis.lignes.length, lu.devis.totalTtc], [90, "2700.00"], nom);
    });
  });

  await cas("un devis de trois pages se lit en entier, page par page, avec le total de la dernière", async () => {
    const page = (n: number) =>
      JSON.stringify({
        fournisseur: { nom: n === 1 ? "MATERIAUX DU PORT" : null, email: null, telephone: null },
        lignes: Array.from({ length: 60 }, (_, i) => ({ designation: `Raccord laiton 20/27, page ${n}`, reference: `P${n}L${i}`, quantite: "2", unite: "U", prix_unitaire_ht: "12,50", remise_pourcent: null })),
        total_ht: n === 3 ? "4500,00" : `${n * 1500},00`,
        total_ttc: n === 3 ? "5400,00" : null,
      }, null, 2);
    assert.ok([1, 2, 3].map(page).join("").length > 8192 * CARACTERES_PAR_JETON, "ce devis tenait dans une seule réponse : il ne prouve rien");
    const PAGES = ["P1P1", "P2P2", "P3P3"].map((base64) => ({ base64, mimeType: "application/pdf" }));
    await chezChacun(async (nom) => {
      prochaine = { statut: 200, corps: (recu: string) => reponseCoupeeAuPlafond(page(PAGES.findIndex((p) => recu.includes(p.base64)) + 1), recu) };
      const lu = await lireDevisFournisseur(PAGES, "fournisseur");
      assert.ok(lu.ok, `${nom} : ${!lu.ok ? lu.raison : ""}`);
      assert.deepEqual([lu.devis.emetteur?.nom, lu.devis.totalHt, lu.devis.totalTtc], ["MATERIAUX DU PORT", "4500.00", "5400.00"], nom);
      assert.deepEqual(lu.devis.lignes.map((l) => l.reference), [1, 2, 3].flatMap((n) => Array.from({ length: 60 }, (_, i) => `P${n}L${i}`)), nom);
    });
  });

  // « Reprenez la photo, bien à plat » se disait quelle que soit la panne : le
  // patron recommençait une photo qui était bonne.
  await cas("un devis non lu dit pourquoi, et n'accuse la photo que si elle est illisible", async () => {
    await chezChacun(async (nom) => {
      const raison = async (statut: number, corps: typeof prochaine.corps) => {
        prochaine = { statut, corps };
        const lu = await lireDevisFournisseur([PAGE], "fournisseur");
        assert.ok(!lu.ok, nom);
        return lu.raison;
      };
      assert.doesNotMatch(await raison(429, { error: { message: "rate limit" } }), /photo/, nom);
      assert.match(await raison(200, modeleQuiEcrit("Je ne vois rien sur cette image.")), /Reprenez la photo/, nom);
    });
  });

  // **Tous les lecteurs, pas les trois qu'on vient de toucher.** Chacun devait
  // penser à regarder s'il avait été coupé ; sept l'oubliaient, et répondaient
  // « rien d'exploitable » ou « aucune période » d'une photo qui était bonne.
  await cas("coupé avant d'avoir rien dit, chaque lecteur dit la coupure, ou se tait ; aucun n'accuse la photo", async () => {
    const { lireCroquis } = await import("../src/server/ai/services/lire-croquis");
    const { lireAllureDevis } = await import("../src/server/ai/services/lire-allure-devis");
    const { lireCalendrierEcole } = await import("../src/server/ai/services/lire-calendrier-ecole");
    const { lireAttestation } = await import("../src/server/ai/services/lire-attestation");
    const { lireDocumentVehicule } = await import("../src/server/ai/services/lire-document-vehicule");
    const { lireFactureHorsAtlas } = await import("../src/server/ai/services/lire-facture-hors-atlas");
    const { observer } = await import("../src/server/diagnostic/observation");
    const { lireLeHt } = await import("../src/server/import/lire-piece");
    const parlent = [
      ["ticket", () => lireTicket([IMAGE])],
      ["devis fournisseur", () => lireDevisFournisseur([IMAGE], "fournisseur")],
      ["croquis", () => lireCroquis(IMAGE.base64, IMAGE.mimeType)],
      ["allure", () => lireAllureDevis(IMAGE.base64, IMAGE.mimeType)],
      ["calendrier", () => lireCalendrierEcole(IMAGE.base64, IMAGE.mimeType)],
      ["végétal", () => observer([IMAGE])],
    ] as const;
    const seTaisent = [
      ["attestation", () => lireAttestation(IMAGE.base64, IMAGE.mimeType)],
      ["véhicule", () => lireDocumentVehicule(IMAGE.base64, IMAGE.mimeType)],
      ["facture hors de Cause", () => lireFactureHorsAtlas(IMAGE.base64, IMAGE.mimeType)],
    ] as const;
    await chezChacun(async (nom) => {
      prochaine = { statut: 200, corps: modeleQuiEcrit(`{"periodes":[${"x".repeat(60_000)}`) };
      for (const [lecteur, lire] of parlent) {
        const r = await lire();
        assert.ok(!r.ok && /coupée/.test(r.raison), `${nom}, ${lecteur} : ${JSON.stringify(r).slice(0, 160)}`);
      }
      for (const [lecteur, lire] of seTaisent) assert.equal(await lire(), null, `${nom}, ${lecteur}`);
      // Sans texte à lire, la pièce part en image ; coupée, elle lève, et la
      // facture n'est pas marquée « cherchée » sans son HT.
      await assert.rejects(lireLeHt(new Uint8Array([1, 2, 3])), /pas répondu/, `${nom}, pièce importée`);
    });
  });

  await cas("un document montré à l'assistant dit qu'il a été lu en partie", async () => {
    await chezChacun(async (nom) => {
      const devis = Array.from({ length: 60 }, (_, i) => `Ligne ${i + 1} : taille de haie, 12 ml à 18,00 €/ml`).join("\n");
      prochaine = { statut: 200, corps: modeleQuiEcrit(devis) };
      const entier = await regarderPhoto([IMAGE]);
      assert.ok(entier.ok && entier.lecture === devis, `${nom} : un devis de 60 lignes est coupé`);
      prochaine = { statut: 200, corps: modeleQuiEcrit(`${devis}\n`.repeat(20)) };
      const partiel = await regarderPhoto([IMAGE]);
      assert.ok(partiel.ok && /pas été lue/.test(partiel.lecture.slice(-200)), `${nom} : la coupure ne se dit pas`);
      // Trois pages : chacune sa place, dans l'ordre, et celle qui manque se dit.
      const pages = ["P1P1", "P2P2", "P3P3"].map((base64) => ({ base64, mimeType: "application/pdf" }));
      prochaine = { statut: 200, corps: (recu: string) => modeleQuiEcrit(recu.includes("P2P2") ? "" : `${recu.includes("P1P1") ? "PAGE 1" : "PAGE 3"}\n${devis.repeat(3)}`)(recu) };
      const trois = await regarderPhoto(pages);
      assert.ok(trois.ok, nom);
      assert.match(trois.lecture, /PAGE 1[^]*Cette page n'a pas pu être lue[^]*PAGE 3/, `${nom} : une page perdue ne se dit pas`);
      assert.ok(trois.lecture.indexOf("PAGE 1") === 0 && trois.lecture.indexOf("PAGE 3") > 0 && !/arrêtée/.test(trois.lecture), `${nom} : un document de trois pages est coupé`);
    });
  });

  console.log("\n=== Ce qui a été traité chez le fournisseur ne se dit pas « panne » ===");

  // **Le compteur ne compte plus ce que le fournisseur a refusé** (16 décembre
  // 2026). Il faut donc que le nom de l'erreur dise vrai : une réponse REÇUE
  // puis illisible, ou une attente coupée par notre délai, ont pu être
  // facturées, et se comptent. Elles tombaient dans le même `catch` que la
  // panne réseau, sous « fournisseur_indisponible », et ne se comptaient plus.
  const CINQ_CHEMINS = [
    ["Anthropic, texte", () => fournisseurLLMAnthropic.genererTexte("s", "m")],
    ["Anthropic, image", () => fournisseurLLMAnthropic.lireImages!("s", "c", [{ base64: "AAAA", mimeType: "image/jpeg" }], { maxTokens: 100 })],
    ["Anthropic, outils", () => fournisseurLLMAnthropic.genererAvecOutils!("s", [{ role: "user", contenu: "x" }], OUTILS)],
    ["OpenAI, texte", () => fournisseurLLMOpenAI.genererTexte("s", "m")],
    ["OpenAI, dictée", () => fournisseurTranscriptionOpenAI.transcrire(Buffer.from(temoinWebm()))],
  ] as const;

  await cas("une réponse 200 illisible est une réponse invalide, sur les cinq chemins", async () => {
    prochaine = { statut: 200, corps: "{ceci n'est pas du JSON" };
    for (const [nom, appeler] of CINQ_CHEMINS) {
      const r = await appeler();
      assert.ok(!r.succes, nom);
      assert.equal(r.erreur.type, "reponse_invalide", `${nom} : ${r.erreur.type}`);
    }
  });

  await cas("une attente coupée par notre délai est un délai dépassé, sur les cinq chemins", async () => {
    const vrai = globalThis.fetch;
    globalThis.fetch = async () => {
      throw new DOMException("This operation was aborted", "AbortError");
    };
    try {
      for (const [nom, appeler] of CINQ_CHEMINS) {
        const r = await appeler();
        assert.ok(!r.succes, nom);
        assert.equal(r.erreur.type, "timeout", `${nom} : ${r.erreur.type}`);
      }
    } finally {
      globalThis.fetch = vrai;
    }
  });

  await cas("un fournisseur injoignable, lui, est une panne, et rien n'est parti", async () => {
    const vrai = globalThis.fetch;
    globalThis.fetch = async () => {
      throw new TypeError("fetch failed", { cause: Object.assign(new Error("connect ECONNREFUSED"), { code: "ECONNREFUSED" }) });
    };
    try {
      for (const [nom, appeler] of CINQ_CHEMINS) {
        const r = await appeler();
        assert.ok(!r.succes, nom);
        assert.equal(r.erreur.type, "fournisseur_indisponible", `${nom} : ${r.erreur.type}`);
      }
    } finally {
      globalThis.fetch = vrai;
    }
  });

  // **Dans le doute, on compte.** Une liaison coupée après l'envoi a pu être
  // traitée et facturée : seule une connexion jamais établie dit « rien n'est
  // parti ». Une cause inconnue se range du côté qui compte.
  await cas("une liaison coupée en route, ou une cause inconnue, n'est jamais dite « rien n'est parti »", async () => {
    const vrai = globalThis.fetch;
    try {
      for (const cause of [Object.assign(new Error("socket hang up"), { code: "ECONNRESET" }), Object.assign(new Error("other side closed"), { code: "UND_ERR_SOCKET" }), undefined]) {
        globalThis.fetch = async () => {
          throw new TypeError("fetch failed", { cause });
        };
        for (const [nom, appeler] of CINQ_CHEMINS) {
          const r = await appeler();
          assert.ok(!r.succes, nom);
          assert.notEqual(r.erreur.type, "fournisseur_indisponible", `${nom}, ${cause?.message ?? "sans cause"} : compté comme si rien n'était parti`);
        }
      }
    } finally {
      globalThis.fetch = vrai;
    }
  });

  // Le type et le code d'un refus viennent du fournisseur (ou d'une adresse
  // réglée par `ANTHROPIC_BASE_URL`) : le journal n'en garde que ce qui a la
  // forme d'un code.
  await cas("le journal ne recopie pas un type ou un code de refus qui n'a pas la forme d'un code", async () => {
    const piege = "x".repeat(5000) + "\nfaux: journal";
    prochaine = { statut: 400, corps: { error: { type: piege, code: piege, message: "Jean Dupont, 3 rue des Lilas" } } };
    const journal = await journalPendant(() => fournisseurLLMAnthropic.genererTexte("s", "m"));
    assert.ok(journal.includes("ia_refus_fournisseur"), "le refus n'a pas été journalisé du tout");
    assert.ok(!journal.includes("xxxxxxxxxx"), "un type de refus de 5 000 caractères a été recopié dans le journal");
    assert.ok(!journal.includes("Dupont"), "le message du fournisseur a été journalisé");
  });

  console.log("\n=== La chaîne entière : une clé posée, une dictée COMPRISE ===");

  // C'est le maillon qui manquait, et la question même du patron : est-ce que
  // brancher un fournisseur change quelque chose à ce qu'il obtient ? Les
  // suites précédentes éprouvent l'appel ; celle-ci éprouve la CONSÉQUENCE —
  // la dictée cesse d'être recopiée mot à mot, et le brouillon porte
  // `lecture = "modele"`.
  const { extraire } = await import("../src/server/ai/services/extraction-service");
  const DICTEE = "Taille de haie de laurier, 20 mètres linéaires, un chêne mort à abattre, deux jours, deux hommes.";

  await cas("le fournisseur configuré est réellement celui qu'on appelle", async () => {
    prochaine = {
      statut: 200,
      corps: {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              prestations: [
                { libelle: "Taille de haie de laurier", quantite: "20", unite: "m" },
                { libelle: "Abattage d'un chêne mort" },
              ],
              materiel: [],
              dureePrevue: "2 jours",
              tailleEquipe: "2",
            }),
          },
        ],
      },
    };
    const r = await extraire(DICTEE);
    assert.ok(r.succes, "L'extraction aurait dû aboutir.");
    assert.equal(r.lecture, "modele", "La dictée est encore recopiée mot à mot alors qu'un modèle a répondu.");
    // La preuve que c'est bien le modèle qui a parlé : « abattage » n'apparaît
    // nulle part dans la dictée. Une recopie ne pourrait pas l'inventer — et
    // c'est précisément ce que le patron attend d'un modèle.
    assert.match(JSON.stringify(r.proposition), /Abattage/, "La proposition ne vient pas de la réponse du modèle.");
    assert.equal(r.proposition.prestations.length, 2);
  });

  await cas("un fournisseur en panne renvoie à la recopie, jamais à un écran mort", async () => {
    prochaine = { statut: 500, corps: {} };
    const r = await extraire(DICTEE);
    assert.ok(r.succes, "Une panne du fournisseur ne doit jamais bloquer le patron.");
    assert.equal(r.lecture, "litterale");
    assert.ok((r.proposition.prestations.length ?? 0) > 0, "La recopie doit tout de même produire des lignes.");
  });

  serveur.close();
  console.log(`\n${echecs === 0 ? "✅" : "❌"} Appels aux fournisseurs — ${echecs} échec(s).`);
  if (echecs > 0) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  serveur.close();
  process.exit(1);
});
