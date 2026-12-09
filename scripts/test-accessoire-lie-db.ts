import assert from "node:assert/strict";
import { pool } from "../src/server/db/client";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as brouillonsRepo from "../src/server/repositories/brouillons-informations";
import { listerPrestations, listerPrestationsDuDevis, completerPrestation, supprimerPrestation } from "../src/server/repositories/prestations";
import { confirmerBrouillon } from "../src/server/ai/services/brouillon-service";
import { lignesVendables } from "../src/lib/lignes-vendables";
import { brouillonVide, type LigneExtraite, type PropositionExtraction } from "../src/server/ai/schemas/extraction";
import { fermerLimiteur } from "../src/server/rate-limit";
import { nettoyerBase } from "./_test-db";

// **L'ÉVACUATION VA SOUS LE TRAVAIL QU'ELLE SERT, MÊME SANS UN MOT COMMUN** —
// sa capture du 8 décembre 2026 : « Évacuation des déchets de l'arrachage de
// l'olivier » rangée sous la haie de cyprès. Le modèle nomme le travail
// (`accompagne`), la confirmation du brouillon pose le lien en base
// (migration 0218), et le découpage du devis le suit. Sous `atlas_app`, de la
// dictée lue jusqu'aux lignes.

let passed = 0;
let failed = 0;
async function test(nom: string, fn: () => Promise<void>) {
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

async function entreprise(n: string) {
  const { entreprise: e, utilisateurId } = await entreprisesRepo.creerEntreprise(
    { nom: `Accessoire ${n}` },
    { email: `accessoire-${n}-${Date.now()}@t.test` }
  );
  return { entrepriseId: e.id, utilisateurId };
}

const ligne = (libelle: string, nature: string | null, accompagne: string | null = null): LigneExtraite => ({
  libelle, description: null, quantite: null, unite: null, nature, espece: null, prix: null,
  detail: accompagne ? "On emporte tout ce qui vient du fond." : null, accompagne, aConfirmer: false,
});

const SA_DICTEE: PropositionExtraction = {
  ...brouillonVide(),
  prestations: [
    ligne("Taille de réduction d'une haie de cyprès", "haie"),
    ligne("Arrachage d'un olivier", "dessouchage"),
    ligne("Évacuation", "evacuation", "Arrachage d'un olivier"),
  ],
};

async function chantierDicte(nom: string) {
  const A = await entreprise(nom);
  const c = await chantiersRepo.creerChantier(A, { nom: "Olivier" });
  await brouillonsRepo.enregistrerGeneration(A, c.id, SA_DICTEE, "haie, arrachage de l'olivier, on emporte tout ce qui vient du fond");
  assert.ok((await confirmerBrouillon(A, c.id)).succes, "le brouillon se confirme");
  const ps = await listerPrestations(A, c.id);
  const par = (l: string) => ps.find((p) => p.libelle === l)!;
  return { A, c, arrachage: par("Arrachage d'un olivier"), evacuation: par("Évacuation"), haie: par("Taille de réduction d'une haie de cyprès") };
}

async function main() {
  await nettoyerBase();

  await test("la confirmation pose le lien vers le travail que le modèle a nommé", async () => {
    const { arrachage, evacuation, haie } = await chantierDicte("lien");
    assert.equal(evacuation.accompagneId, arrachage.id);
    assert.equal(haie.accompagneId, null);
    assert.equal(arrachage.accompagneId, null);
  });

  await test("le devis range l'évacuation sous l'arrachage, pas sous la haie dictée en premier", async () => {
    const { A, c } = await chantierDicte("devis");
    const { lignes } = lignesVendables(await listerPrestationsDuDevis(A, c.id));
    assert.deepEqual(lignes.find((l) => l.membres.includes("Arrachage d'un olivier"))!.membres, ["Arrachage d'un olivier", "Évacuation"]);
    assert.deepEqual(lignes.find((l) => l.membres.includes("Taille de réduction d'une haie de cyprès"))!.membres, ["Taille de réduction d'une haie de cyprès"]);
  });

  await test("supprimer le travail laisse l'évacuation sans lien, jamais une erreur", async () => {
    const { A, c, arrachage } = await chantierDicte("suppression");
    await supprimerPrestation(A, arrachage.id);
    const evacuation = (await listerPrestations(A, c.id)).find((p) => p.libelle === "Évacuation")!;
    assert.equal(evacuation.accompagneId, null);
  });

  await test("une évacuation ne peut pas viser le travail d'une autre entreprise", async () => {
    const chezA = await chantierDicte("chez-a");
    const chezB = await chantierDicte("chez-b");
    await assert.rejects(completerPrestation(chezA.A, chezA.evacuation.id, { accompagneId: chezB.arrachage.id }));
  });

  console.log(`\n${passed} réussi(s), ${failed} échoué(s)`);
  await fermerLimiteur();
  await pool.end();
  if (failed > 0) process.exit(1);
}

main().catch(async (e) => {
  console.error(e);
  await fermerLimiteur();
  await pool.end();
  process.exit(1);
});
