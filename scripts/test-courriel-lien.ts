import assert from "node:assert/strict";
import { htmlDuCourriel } from "../src/lib/courriel-html";
import { envoyerParBrevo } from "../src/server/courriel/brevo";

// Un lien dans un e-mail de Cause se TOUCHE (sa capture du 14 décembre 2026).
// En texte brut seul, c'est la messagerie qui décide d'en faire un lien, et la
// sienne ne l'a pas fait : l'invitation du comptable arrivait avec une adresse
// noire, à recopier à la main.

let passed = 0;
let failed = 0;
async function test(nom: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    console.log(`✅ ${nom}`);
    passed++;
  } catch (err) {
    console.error(`❌ ${nom}`);
    console.error(`   ${err instanceof Error ? err.message : err}`);
    failed++;
  }
}

async function principal() {
  const LIEN = "https://cause.fr/comptable/connexion?email=c%40x.fr&a=1";

  await test("un texte sans lien reste en texte seul", () => {
    assert.equal(htmlDuCourriel("Votre code : 123456\n\nIl vaut un quart d'heure."), null);
  });

  await test("le lien devient un vrai lien, son adresse entière, l'esperluette échappée", () => {
    const html = htmlDuCourriel(`Pour entrer : ${LIEN}\nUn code vous arrive.`);
    assert.ok(html, "un texte avec un lien porte une partie HTML");
    const href = "https://cause.fr/comptable/connexion?email=c%40x.fr&amp;a=1";
    assert.ok(html.includes(`<a href="${href}">${href}</a>`), html);
  });

  await test("le reste du texte est échappé, et les lignes restent des lignes", () => {
    const html = htmlDuCourriel(`<b>Eden & Fils</b> vous invite\n\nPour entrer : ${LIEN}`)!;
    assert.ok(html.includes("&lt;b&gt;Eden &amp; Fils&lt;/b&gt;"), html);
    assert.ok(!html.includes("<b>"), "aucune balise venue du texte");
    assert.ok(html.includes("<br>"), html);
  });

  await test("le point qui finit une phrase n'entre pas dans le lien", () => {
    const html = htmlDuCourriel("Ouvrez https://cause.fr/comptable/connexion.")!;
    assert.ok(html.includes('<a href="https://cause.fr/comptable/connexion">https://cause.fr/comptable/connexion</a>.'), html);
  });

  await test("Brevo reçoit le texte ET le HTML quand le texte porte un lien", async () => {
    const fetchDOrigine = globalThis.fetch;
    let corps: Record<string, unknown> = {};
    globalThis.fetch = (async (_url: unknown, init?: { body?: unknown }) => {
      corps = JSON.parse(String(init?.body));
      return new Response("{}", { status: 201 });
    }) as typeof fetch;
    try {
      const texte = `Pour entrer : ${LIEN}`;
      const r = await envoyerParBrevo({ a: "c@x.fr", objet: "Invitation", texte }, { cle: "k", expediteur: "contact@cause.fr" });
      assert.deepEqual(r, { ok: true });
      assert.equal(corps.textContent, texte);
      assert.ok(String(corps.htmlContent ?? "").includes('<a href="'), `htmlContent absent : ${JSON.stringify(corps)}`);

      await envoyerParBrevo({ a: "c@x.fr", objet: "Code", texte: "Votre code : 123456" }, { cle: "k", expediteur: "contact@cause.fr" });
      assert.equal("htmlContent" in corps, false, "un e-mail sans lien part comme avant");
    } finally {
      globalThis.fetch = fetchDOrigine;
    }
  });

}

principal().then(() => {
  console.log(`\n${passed} réussi(s), ${failed} échoué(s)`);
  if (failed) process.exit(1);
});
