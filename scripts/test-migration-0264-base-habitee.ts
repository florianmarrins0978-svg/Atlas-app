import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import { identiteDeLEmetteur } from "../src/server/repositories/factures";

/**
 * **LA MIGRATION 0264 SUR UNE BASE QUI A DÉJÀ DES CONTRATS PARTIS.**
 *
 * Elle fige l'en-tête de chaque contrat d'entretien envoyé avant elle sur ce
 * qu'il montre ce jour-là. Elle écrit sous FORCE RLS, sans contexte : une base
 * vide la rendrait verte sans rien prouver (`.claude/rules/migrations.md`). Et
 * elle écrit en SQL un objet que le code lit en TypeScript : une clé mal
 * recopiée ne lèverait rien, elle imprimerait un vide.
 */

const FICHIER = path.join(__dirname, "..", "drizzle", "0264_contrat_garde_son_en_tete.sql");
const SCHEMA = `epreuve_0264_${process.pid}`;
const ENTREPRISES = [
  {
    id: "11111111-1111-1111-1111-111111111111",
    nom: "Jardins Rialland",
    adresse: "3 rue des Saules, Rezé",
    siret: "12345678200010",
    numeroRm: "RM 44",
    email: "contact@example.com",
    telephone: "0240000001",
    iban: "FR7630006000011234567890189",
    titulaireCompte: "Jardins Rialland",
    formeJuridique: "sarl",
    capitalSocial: "1000.00",
    villeRcs: "Nantes",
    assureurDecennale: "Assurance du Bocage",
    adresseAssureurDecennale: "1 place de la Mairie, Clisson",
    attestationDecennaleCle: "attestations/rialland.pdf",
    attestationDecennaleMime: "application/pdf",
    contratDecennale: "D-2026-41",
    couvertureDecennale: "France métropolitaine",
    mediateurNom: "Médiateur de la consommation",
    mediateurCoordonnees: "mediateur.example",
    mentionsLegalesPosition: "bas",
    regimeTva: "assujettie",
    numeroTva: "FR32123456782",
  },
  // Une entreprise qui n'a presque rien rempli : ses vides restent vides.
  {
    id: "44444444-4444-4444-4444-444444444444",
    nom: "Bocage Services",
    adresse: null, siret: null, numeroRm: null, email: null, telephone: null, iban: null, titulaireCompte: null,
    formeJuridique: null, capitalSocial: null, villeRcs: null, assureurDecennale: null, adresseAssureurDecennale: null,
    attestationDecennaleCle: null, attestationDecennaleMime: null, contratDecennale: null, couvertureDecennale: null,
    mediateurNom: null, mediateurCoordonnees: null, mentionsLegalesPosition: null, regimeTva: null, numeroTva: null,
  },
];
const COLONNES = [
  ["nom", "nom"], ["adresse", "adresse"], ["siret", "siret"], ["numero_rm", "numeroRm"], ["email", "email"],
  ["telephone", "telephone"], ["iban", "iban"], ["titulaire_compte", "titulaireCompte"], ["forme_juridique", "formeJuridique"],
  ["capital_social", "capitalSocial"], ["ville_rcs", "villeRcs"], ["assureur_decennale", "assureurDecennale"],
  ["adresse_assureur_decennale", "adresseAssureurDecennale"], ["attestation_decennale_cle", "attestationDecennaleCle"],
  ["attestation_decennale_mime", "attestationDecennaleMime"], ["contrat_decennale", "contratDecennale"],
  ["couverture_decennale", "couvertureDecennale"], ["mediateur_nom", "mediateurNom"], ["mediateur_coordonnees", "mediateurCoordonnees"],
  ["mentions_legales_position", "mentionsLegalesPosition"], ["regime_tva", "regimeTva"], ["numero_tva", "numeroTva"],
] as const;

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

/** Les tables réduites à ce que la migration lit et touche, écrites à la main : le schéma TypeScript décrit l'état d'APRÈS. */
const cloisonnee = (nom: string, colonnes: string) => `
  CREATE TABLE "${nom}" ("id" uuid PRIMARY KEY DEFAULT gen_random_uuid(), "entreprise_id" uuid NOT NULL, ${colonnes});
  ALTER TABLE "${nom}" ENABLE ROW LEVEL SECURITY;
  ALTER TABLE "${nom}" FORCE ROW LEVEL SECURITY;
  CREATE POLICY "${nom}_isolation" ON "${nom}"
    USING ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid)
    WITH CHECK ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid);`;
const TABLES_AVANT = `
  CREATE TABLE "entreprises" ("id" uuid PRIMARY KEY, ${COLONNES.map(([c]) => `"${c}" ${c === "capital_social" ? "numeric(12,2)" : "text"}`).join(", ")});
  ${cloisonnee("clients", '"nom" text NOT NULL, "civilite" text, "adresse" text, "telephone" text')}
  ${cloisonnee("contrats_entretien", `"client_id" uuid NOT NULL, "statut" text NOT NULL`)}
`;

async function main() {
  const url = process.env.DATABASE_ADMIN_URL || process.env.DATABASE_URL;
  if (!url) {
    console.error("❌ Ni DATABASE_ADMIN_URL ni DATABASE_URL : impossible de mesurer quoi que ce soit.");
    process.exit(1);
  }
  const pool = new Pool({ connectionString: url });
  const client = await pool.connect();
  const sous = (e: string) => client.query(`SELECT set_config('app.entreprise_id', $1, false)`, [e]);
  const sansContexte = () => client.query(`SELECT set_config('app.entreprise_id', '', false)`);
  const migrer = () => client.query(readFileSync(FICHIER, "utf8"));
  const lire = async (requete: string) => (await client.query(requete)).rows;
  const poser = async (requete: string, valeurs: unknown[]) => (await client.query(requete, valeurs)).rows[0]?.id as string;

  try {
    await client.query(`CREATE SCHEMA "${SCHEMA}"`);
    await client.query(`SET search_path TO "${SCHEMA}"`);
    await client.query(TABLES_AVANT);
    for (const e of ENTREPRISES) {
      await sous(e.id);
      await client.query(
        `INSERT INTO "entreprises" ("id", ${COLONNES.map(([c]) => `"${c}"`).join(", ")}) VALUES ($1, ${COLONNES.map((_, i) => `$${i + 2}`).join(", ")})`,
        [e.id, ...COLONNES.map(([, cle]) => e[cle])]
      );
      const costa = await poser(`INSERT INTO "clients" ("entreprise_id", "nom", "civilite", "adresse", "telephone") VALUES ($1, 'Costa', 'mme', '12 chemin des Vignes', '0600000002') RETURNING id`, [e.id]);
      const contrat = (clientId: string, statut: string) =>
        client.query(`INSERT INTO "contrats_entretien" ("entreprise_id", "client_id", "statut") VALUES ($1, $2, $3)`, [e.id, clientId, statut]);
      await contrat(costa, "envoye");
      await contrat(costa, "accepte");
      await contrat(costa, "refuse");
      // Un brouillon n'est parti chez personne : il n'a rien à figer.
      await contrat(costa, "brouillon");
      // Son client a disparu depuis (aucune clé étrangère ici, comme une ligne orpheline) : rien ne s'invente.
      await contrat("99999999-9999-9999-9999-999999999999", "accepte");
    }
    // Un script de migration ne pose aucun contexte : c'est toute la question.
    await sansContexte();
    assert.deepEqual(await lire(`SELECT * FROM "contrats_entretien"`), [], "le propriétaire voit les contrats sans contexte : la mesure ne prouverait rien");

    console.log("=== 0264 sur une base qui a déjà des contrats partis ===");
    await cas("elle s'applique sans contexte d'entreprise", async () => {
      await migrer();
    });
    await cas("chaque contrat parti fige l'en-tête qu'il montre, avec les clés et les valeurs que le code construit, dans chaque entreprise ; un brouillon ne fige rien", async () => {
      for (const e of ENTREPRISES) {
        await sous(e.id);
        const lignes = await lire(`SELECT "statut", "client_id"::text AS client, "en_tete_fige" AS fige FROM "contrats_entretien" ORDER BY "statut", "client_id"`);
        // Ce que le code construit de la même ligne d'entreprise (`enTeteDuJour`).
        const emetteur = identiteDeLEmetteur(e as unknown as Parameters<typeof identiteDeLEmetteur>[0]);
        const costa = { clientNom: "Costa", clientCivilite: "mme", clientAdresse: "12 chemin des Vignes", clientTelephone: "0600000002" };
        const disparu = { clientNom: null, clientCivilite: null, clientAdresse: null, clientTelephone: null };
        const orphelin = "99999999-9999-9999-9999-999999999999";
        assert.equal(lignes.length, 5);
        for (const l of lignes) {
          if (l.statut === "brouillon") {
            assert.equal(l.fige, null, `${e.nom} : un brouillon a été figé`);
            continue;
          }
          assert.deepEqual(l.fige, { ...emetteur, ...(l.client === orphelin ? disparu : costa) }, `${e.nom}, contrat ${l.statut} : l'en-tête figé n'est pas celui que le code imprime`);
        }
      }
    });
    await cas("rejouée, elle ne refige pas un contrat déjà figé sur une entreprise changée depuis", async () => {
      const e = ENTREPRISES[0]!;
      await sous(e.id);
      await client.query(`UPDATE "entreprises" SET "nom" = 'Jardins Rialland-Leroy', "siret" = '87654321600033' WHERE "id" = $1`, [e.id]);
      await client.query(`UPDATE "clients" SET "adresse" = '5 rue Neuve, Nantes'`);
      await sansContexte();
      await migrer();
      await sous(e.id);
      const relus = await lire(`SELECT DISTINCT "en_tete_fige"->>'entrepriseNom' AS nom, "en_tete_fige"->>'entrepriseSiret' AS siret FROM "contrats_entretien" WHERE "statut" <> 'brouillon'`);
      assert.deepEqual(relus, [{ nom: "Jardins Rialland", siret: "12345678200010" }]);
      assert.deepEqual(await lire(`SELECT DISTINCT "en_tete_fige"->>'clientAdresse' AS adresse FROM "contrats_entretien" WHERE "statut" <> 'brouillon' AND "en_tete_fige"->>'clientNom' IS NOT NULL`), [{ adresse: "12 chemin des Vignes" }]);
    });
  } finally {
    await client.query(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`);
    client.release();
    await pool.end();
  }
  console.log(echecs === 0 ? "\n✅ 0264 tient sur une base habitée." : `\n❌ ${echecs} échec(s).`);
  process.exit(echecs > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
