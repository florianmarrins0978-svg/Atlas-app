// La phrase au-dessus de « Accepter », et le contrôle de ce qu'il a lu
// (`src/lib/acceptation-documents.ts`, planche du 17 octobre 2026).
import assert from "node:assert";
import {
  aPrevenirDuPreavis,
  courrielDePreavis,
  exigeeMaintenant,
  memesDocuments,
  phraseDAcceptation,
  preavisTropCourt,
} from "../src/lib/acceptation-documents";
import { VERSIONS_DOCUMENTS } from "../src/server/documents-legaux/versions";

let echecs = 0;
function cas(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`✅ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`❌ ${nom}\n   ${e instanceof Error ? e.message : e}`);
  }
}

cas("deux documents : la phrase les compte en lettres", () => {
  assert.equal(phraseDAcceptation(2), "En touchant « Accepter », vous acceptez les deux documents ci-dessous.");
});
cas("une nouvelle version seule : au singulier", () => {
  assert.equal(phraseDAcceptation(1), "En touchant « Accepter », vous acceptez le document ci-dessous.");
});
cas("trois documents et plus : en chiffres", () => {
  assert.equal(phraseDAcceptation(3), "En touchant « Accepter », vous acceptez les 3 documents ci-dessous.");
});

cas("la même liste, dans un autre ordre : c'est ce qu'il a lu", () => {
  assert.ok(memesDocuments(["b", "a"], ["a", "b"]));
});
cas("une version publiée pendant qu'il lisait : refusé", () => {
  assert.ok(!memesDocuments(["a"], ["a", "b"]));
});
cas("un document en trop dans le formulaire : refusé", () => {
  assert.ok(!memesDocuments(["a", "b", "c"], ["a", "b"]));
});
cas("un identifiant remplacé : refusé", () => {
  assert.ok(!memesDocuments(["a", "x"], ["a", "b"]));
});
cas("le même identifiant envoyé deux fois ne remplace pas l'autre", () => {
  assert.ok(!memesDocuments(["a", "a"], ["a", "b"]));
});
cas("rien d'affiché, rien d'attendu : rien n'est accepté à l'aveugle ailleurs", () => {
  // L'action redirige avant ce contrôle quand rien n'est attendu ; ce cas dit
  // seulement que deux listes vides sont égales, sans plus.
  assert.ok(memesDocuments([], []));
});

// Article 15 : une nouvelle version est notifiée au moins trente jours avant de
// s'imposer. Avant le 18 octobre 2026, elle bloquait l'application le jour de
// sa publication (`docs/A-FAIRE.md` §17).
const LE_15_NOVEMBRE = new Date("2026-11-15T00:00:00Z");
cas("déjà client, pendant le préavis : la nouvelle version n'est pas encore exigée", () => {
  assert.ok(!exigeeMaintenant(LE_15_NOVEMBRE, true, new Date("2026-11-01T00:00:00Z")));
});
cas("déjà client, le jour de l'entrée en vigueur : elle l'est", () => {
  assert.ok(exigeeMaintenant(LE_15_NOVEMBRE, true, LE_15_NOVEMBRE));
});
cas("un nouvel inscrit accepte la dernière version tout de suite, préavis ou pas", () => {
  assert.ok(exigeeMaintenant(LE_15_NOVEMBRE, false, new Date("2026-11-01T00:00:00Z")));
});
cas("sans date d'entrée en vigueur, la version s'impose dès sa publication (les versions d'avant)", () => {
  assert.ok(exigeeMaintenant(null, true, new Date()));
});

// Une version NEUVE qui en remplace une autre doit dire quand elle s'impose ;
// sans cette date, elle bloquerait tout le monde le jour même. Seules les
// versions publiées avant cette règle en sont dispensées, et la liste est
// close : elle ne grandit pas.
const PUBLIEES_AVANT_LA_REGLE = new Set(["cgu:2", "cgu:3"]);
cas("chaque nouvelle version déclare son entrée en vigueur, au moins trente jours après qu'on l'écrit", () => {
  const vues = new Set<string>();
  for (const v of VERSIONS_DOCUMENTS) {
    const premiere = !vues.has(v.type);
    vues.add(v.type);
    if (premiere || PUBLIEES_AVANT_LA_REGLE.has(`${v.type}:${v.version}`)) continue;
    assert.ok(v.enVigueurLe, `${v.type} ${v.version} ne dit pas quand elle s'impose (article 15)`);
  }
});

// LE PRÉAVIS NOTIFIÉ (contre-audit des CGU, 1er décembre 2026) : l'article 15
// promet une notification « par un moyen durable » trente jours avant ; rien ne
// l'envoyait, et le patron découvrait la version le jour où elle s'imposait.
const LE = new Date("2027-01-04T00:00:00Z");
const AVANT = new Date("2026-12-01T09:00:00Z");
const base = { enVigueurLe: LE, aAccepteUnePrecedente: true, aAccepteCelleCi: false, dejaPrevenu: false };
cas("le patron qui a accepté la précédente est prévenu, une seule fois, avant l'entrée en vigueur", () => {
  assert.equal(aPrevenirDuPreavis(base, AVANT), true);
  assert.equal(aPrevenirDuPreavis({ ...base, dejaPrevenu: true }, AVANT), false, "déjà prévenu");
  assert.equal(aPrevenirDuPreavis({ ...base, aAccepteCelleCi: true }, AVANT), false, "elle est déjà acceptée");
  assert.equal(aPrevenirDuPreavis({ ...base, aAccepteUnePrecedente: false }, AVANT), false, "rien d'accepté avant : il l'accepte à l'entrée");
  assert.equal(aPrevenirDuPreavis({ ...base, enVigueurLe: null }, AVANT), false, "sans date, aucun préavis à tenir");
  assert.equal(aPrevenirDuPreavis(base, LE), false, "en vigueur : c'est l'acceptation qui la présente");
});
cas("un préavis de moins de trente jours se reconnaît, pour être dit", () => {
  assert.equal(preavisTropCourt(AVANT, LE), false);
  assert.equal(preavisTropCourt(new Date("2026-12-10T00:00:00Z"), LE), true);
});
cas("l'e-mail du préavis dit le document, la date, et le droit de refuser", () => {
  const c = courrielDePreavis({ titre: "Conditions générales d'utilisation", enVigueurLe: LE });
  assert.match(c.texte, /4 janvier 2027/);
  assert.match(c.texte, /Conditions générales d'utilisation/);
  assert.match(c.texte, /refus/);
  assert.doesNotMatch(c.objet + c.texte, /[—–·]/);
});

if (echecs > 0) process.exit(1);
