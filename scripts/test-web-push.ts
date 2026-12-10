/**
 * L'envoi Web Push de Cause, confronté aux textes qui le définissent.
 *
 * Une notification mal chiffrée ou mal signée ne produit AUCUNE erreur chez
 * nous : le service d'Apple rend un 403 sans raison, ou le téléphone jette le
 * message en silence. Rien ne se verrait, sauf un patron qui ne reçoit jamais
 * rien. D'où ce contrôle, qui ne demande ni réseau ni téléphone :
 *
 *   · le chiffrement rend, octet pour octet, le message d'exemple publié dans
 *     la RFC 8291 (annexe A) ;
 *   · le navigateur sait le déchiffrer (aller-retour avec sa clé privée) ;
 *   · le jeton VAPID se vérifie avec la clé publique, en ES256 brut (RFC 8292) ;
 *   · une adresse hors des services reconnus ne part jamais sur le réseau.
 *
 * Usage : npx tsx scripts/test-web-push.ts
 */
import assert from "node:assert/strict";
import { createECDH, createPublicKey, verify } from "node:crypto";
import { mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  chiffrerPourLeNavigateur,
  envoyerAuNavigateur,
  jetonVapid,
} from "../src/server/notifications/web-push";
import { clesDeLEspace, nouvellesClesVapid } from "./cles-notifications.mjs";
import { dechiffrerCommeLeNavigateur } from "./_navigateur-push-essai";

let echecs = 0;
let reussis = 0;
async function essai(nom: string, f: () => void | Promise<void>) {
  try {
    await f();
    reussis++;
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}\n    ${e instanceof Error ? e.message : e}`);
  }
}

// RFC 8291, annexe A : les valeurs publiées, recopiées telles quelles.
const RFC = {
  texte: "When I grow up, I want to be a watermelon",
  emetteurPrivee: "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw",
  emetteurPublique: "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8",
  navigateurPrivee: "q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94",
  navigateurPublique: "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
  sel: "DGv6ra1nlYgDCS1FRnbzlw",
  secret: "BTBZMqHH6r4Tts7J_aSIgg",
  message:
    "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN",
};
const b = (s: string) => Buffer.from(s, "base64url");

async function main() {
  console.log("\nWeb Push, chiffrement et signature\n");

  await essai("les clés de l'exemple se correspondent (la recopie de la RFC est juste)", () => {
    const e = createECDH("prime256v1");
    e.setPrivateKey(b(RFC.emetteurPrivee));
    assert.equal(e.getPublicKey().toString("base64url"), RFC.emetteurPublique);
    const n = createECDH("prime256v1");
    n.setPrivateKey(b(RFC.navigateurPrivee));
    assert.equal(n.getPublicKey().toString("base64url"), RFC.navigateurPublique);
  });

  await essai("le message chiffré est celui de la RFC 8291, octet pour octet", () => {
    const corps = chiffrerPourLeNavigateur(
      Buffer.from(RFC.texte, "utf8"),
      { p256dh: RFC.navigateurPublique, auth: RFC.secret },
      { sel: b(RFC.sel), clePriveeEmetteur: b(RFC.emetteurPrivee) }
    );
    assert.equal(corps.toString("base64url"), RFC.message);
  });

  await essai("le navigateur relit un message tiré au hasard (aller-retour)", () => {
    const texte = JSON.stringify({ titre: "Correction demandée", corps: "Reprise de toiture, M. Faucher.", lien: "/" });
    const corps = chiffrerPourLeNavigateur(Buffer.from(texte, "utf8"), { p256dh: RFC.navigateurPublique, auth: RFC.secret });
    assert.equal(dechiffrerCommeLeNavigateur(corps, b(RFC.navigateurPrivee), b(RFC.navigateurPublique), b(RFC.secret)), texte);
    // Le sel et la clé de l'émetteur changent à chaque message.
    const autre = chiffrerPourLeNavigateur(Buffer.from(texte, "utf8"), { p256dh: RFC.navigateurPublique, auth: RFC.secret });
    assert.notEqual(autre.subarray(0, 16).toString("hex"), corps.subarray(0, 16).toString("hex"), "le sel s'est répété");
  });

  await essai("le jeton VAPID se vérifie avec la clé publique, en ES256 brut", () => {
    const paire = nouvellesClesVapid();
    const cles = { ...paire, sujet: "mailto:contact@cause.fr" };
    const maintenant = new Date("2026-12-09T10:00:00Z");
    const jeton = jetonVapid("https://web.push.apple.com/QGuQyavXutnMHqv", cles, maintenant);
    const [enTete, corps, signature] = jeton.split(".");
    assert.deepEqual(JSON.parse(b(enTete).toString()), { typ: "JWT", alg: "ES256" });
    const revendications = JSON.parse(b(corps).toString());
    assert.equal(revendications.aud, "https://web.push.apple.com", "l'audience doit être l'ORIGINE du service, sans chemin");
    assert.equal(revendications.sub, "mailto:contact@cause.fr");
    assert.equal(revendications.exp, Math.floor(maintenant.getTime() / 1000) + 12 * 3600);
    assert.equal(b(signature).length, 64, "une signature ES256 brute fait 64 octets (r‖s), pas du DER");
    const publique = b(paire.publique);
    const cle = createPublicKey({
      format: "jwk",
      key: { kty: "EC", crv: "P-256", x: publique.subarray(1, 33).toString("base64url"), y: publique.subarray(33).toString("base64url") },
    });
    assert.ok(
      verify("sha256", Buffer.from(`${enTete}.${corps}`), { key: cle, dsaEncoding: "ieee-p1363" }, b(signature)),
      "la signature ne se vérifie pas"
    );
  });

  await essai("la paire de l'espace se crée une fois et ne se remplace jamais", () => {
    const dossier = mkdtempSync(path.join(tmpdir(), "cles-notifications-"));
    try {
      const premiere = clesDeLEspace(dossier);
      assert.deepEqual(clesDeLEspace(dossier), premiere, "un second allumage a changé la paire : tous les téléphones deviendraient muets");
      assert.equal(statSync(path.join(dossier, "cles-notifications.json")).mode & 0o777, 0o600, "la clé privée doit être lisible par lui seul");
      // Un fichier abîmé se dit, il ne se remplace pas en silence.
      writeFileSync(path.join(dossier, "cles-notifications.json"), "{}");
      assert.throws(() => clesDeLEspace(dossier), /jamais à remplacer/);
    } finally {
      rmSync(dossier, { recursive: true, force: true });
    }
  });

  await essai("une adresse hors des services reconnus ne part pas sur le réseau", async () => {
    const avant = globalThis.fetch;
    let appele = false;
    globalThis.fetch = (async () => {
      appele = true;
      throw new Error("le réseau a été appelé");
    }) as typeof fetch;
    try {
      const cles = { ...nouvellesClesVapid(), sujet: "mailto:contact@cause.fr" };
      const issue = await envoyerAuNavigateur(
        { endpoint: "http://169.254.169.254/latest/meta-data", p256dh: RFC.navigateurPublique, auth: RFC.secret },
        { titre: "x", corps: "y", lien: "/" },
        cles
      );
      assert.equal(issue.issue, "refuse");
      assert.equal(appele, false, "le serveur a frappé à une adresse interne");
    } finally {
      globalThis.fetch = avant;
    }
  });

  await essai("un abonnement mort (410) se dit « perime », un 201 « parti »", async () => {
    const avant = globalThis.fetch;
    const cles = { ...nouvellesClesVapid(), sujet: "mailto:contact@cause.fr" };
    const abonnement = { endpoint: "https://fcm.googleapis.com/fcm/send/abc", p256dh: RFC.navigateurPublique, auth: RFC.secret };
    try {
      let entetes: Headers | null = null;
      globalThis.fetch = (async (_url: string, init: RequestInit) => {
        entetes = new Headers(init.headers);
        return new Response(null, { status: 201 });
      }) as typeof fetch;
      assert.deepEqual(await envoyerAuNavigateur(abonnement, { titre: "x", corps: "y", lien: "/" }, cles), { issue: "parti" });
      const e = entetes as Headers | null;
      assert.ok(e?.get("authorization")?.startsWith("vapid t="), "l'en-tête VAPID manque");
      assert.equal(e?.get("content-encoding"), "aes128gcm");
      globalThis.fetch = (async () => new Response(null, { status: 410 })) as typeof fetch;
      assert.deepEqual(await envoyerAuNavigateur(abonnement, { titre: "x", corps: "y", lien: "/" }, cles), { issue: "perime" });
    } finally {
      globalThis.fetch = avant;
    }
  });

  console.log(`\n${reussis} réussi(s), ${echecs} échec(s)\n`);
  if (echecs > 0) process.exit(1);
}

void main();
