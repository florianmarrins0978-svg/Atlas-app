import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import PiedDuDevis from "../src/app/chantiers/[id]/devis-complet/PiedDuDevis";
import { SIGNATURE_ESSAI_PNG } from "./_signature-essai";

// ═══════════════════════════════════════════════════════════════════════════
// LE DEVIS SIGNÉ PAR SON CLIENT, SUR L'ÉCRAN DU PATRON
// ═══════════════════════════════════════════════════════════════════════════
//
// Sa capture du 7 décembre 2026 : *« mon client a signé, il me l'a renvoyé,
// accepté. Et moi, quand je fais ouvrir le devis validé, pourquoi je vois pas
// sa signature ? »*. Le PDF signé existait depuis le 18 novembre ; l'écran du
// devis, lui, dessinait un cadre vide quoi qu'il arrive, et réclamait encore
// la mention manuscrite.
//
// Ce que la suite tient, sur le pied rendu en texte (sans serveur ni base) :
//   A. signé, le trait est DANS le cadre « Bon pour accord » ;
//   B. sous la légende, qui a signé et le jour, la phrase même du PDF ;
//   C. la mention du pied ne réclame plus la mention manuscrite ;
//   D. sans signature, le pied d'avant : cadre vide, mention d'avant.
//
// **Sait échouer** : sur le pied d'avant, qui ignorait la signature, A, B et
// C tombent.

let passed = 0;
let failed = 0;
function test(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`✅ ${nom}`);
    passed++;
  } catch (err) {
    console.error(`❌ ${nom}\n   ${err instanceof Error ? err.message : err}`);
    failed++;
  }
}

const SIGNATURE = { png: SIGNATURE_ESSAI_PNG, nom: "Mme Lefèvre", jour: "2026-12-06" };

function pied(signature: typeof SIGNATURE | null): string {
  return renderToStaticMarkup(
    React.createElement(PiedDuDevis, {
      emetteurNom: "Eden Nature",
      validite: "30 jours",
      signature,
    })
  );
}

const texte = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");

test("A. signé, le trait du client est dans le cadre « Bon pour accord »", () => {
  const html = pied(SIGNATURE);
  const cadre = html.match(/<div[^>]*data-atlas="cadre-signature"[^>]*>([\s\S]*?)<\/div>/);
  assert.ok(cadre, "le cadre de signature n'a pas de repère data-atlas=\"cadre-signature\"");
  assert.ok(cadre[1].includes(`src="${SIGNATURE_ESSAI_PNG}"`), "le cadre est vide : la signature du client n'y est pas");
});

test("B. sous le cadre, qui a signé et le jour, comme sur le PDF", () => {
  const t = texte(pied(SIGNATURE));
  assert.ok(t.includes("Bon pour accord, signature du client"), "la légende du cadre a disparu");
  assert.ok(t.includes("Signé en ligne par Mme Lefèvre, le 06/12/2026."), `phrase absente : ${t}`);
});

test("C. signé en ligne, la mention ne réclame plus la mention manuscrite", () => {
  const t = texte(pied(SIGNATURE));
  assert.ok(!t.includes("mention manuscrite"), "le pied réclame encore une signature manuscrite déjà donnée");
  assert.ok(t.includes("Accepté et signé en ligne par le client le 06/12/2026."), `mention absente : ${t}`);
});

test("D. sans signature, le pied d'avant : cadre vide, mention manuscrite", () => {
  const html = pied(null);
  const t = texte(html);
  assert.ok(!html.includes("<img"), "un cadre sans signature porte une image");
  assert.ok(t.includes("Devis établi par Eden Nature, valable 30 jours."), t);
  assert.ok(t.includes("Bon pour accord précédé de la mention manuscrite, daté et signé par le client."), t);
  assert.ok(!t.includes("Signé en ligne"), "un devis non signé se dit signé");
});

console.log(`\n${passed} réussi(s), ${failed} échoué(s)`);
if (failed > 0) process.exit(1);
